import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGHTERS, DT } from '../src/games/karczmageddon/shared/index.ts';
import { DEFAULT_MAP } from '../src/games/karczmageddon/shared/world/map.mjs';
import { BasePickup } from '../src/games/karczmageddon/shared/pickups/BasePickup.ts';
import { HealthPickup } from '../src/games/karczmageddon/shared/pickups/HealthPickup.ts';
import { DamageBoostPickup } from '../src/games/karczmageddon/shared/pickups/DamageBoostPickup.ts';
import {
  PickupSystem,
  pickupSystem,
} from '../src/games/karczmageddon/shared/pickups/PickupSystem.ts';
import { hitPlayer } from '../src/games/karczmageddon/shared/combat/health.ts';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';
import { beginMatch, updateRounds } from '../src/games/karczmageddon/shared/match/rounds.mjs';
const actor = (id = 'a', character = 'fox', team = 0) => {
  const p = { id, character, team, connected: true, ultCharge: 0 };
  FIGHTERS[character].reset(p);
  return p;
};
const world = (...players) => {
  const w = { map: structuredClone(DEFAULT_MAP), players, counter: 0 };
  pickupSystem.reset(w);
  return w;
};
const moveTo = (p, spawn) => Object.assign(p, { x: spawn.x, z: spawn.z });
test('two center pickups have independent state, fixed open spawn positions and no timer respawn', () => {
  const a = actor(),
    w = world(a),
    other = world(actor('b'));
  assert.equal(w.pickups.length, 2);
  assert.ok(w.pickups[0].x < 0 && w.pickups[1].x > 0);
  for (const spawn of w.pickups) {
    assert.equal(spawn.z, 0);
    assert.equal(spawn.respawnMs, null);
    assert.equal(spawn.respawnAt, null);
    assert.equal(
      w.map.cover.some(
        (c) => Math.abs(spawn.x - c.x) < c.w / 2 + 1 && Math.abs(spawn.z - c.z) < c.d / 2 + 1,
      ),
      false,
    );
  }
  moveTo(a, w.pickups[1]);
  pickupSystem.step(w, 1000);
  assert.equal(w.pickups[1].available, false);
  assert.equal(other.pickups[1].available, true);
  moveTo(a, { x: 15, z: 14 });
  pickupSystem.step(w, 1_000_000);
  assert.equal(w.pickups[1].available, false);
});
test('health requires missing HP, restores at most max health, never rewards ult charge or revives', () => {
  const p = actor(),
    w = world(p),
    pack = w.pickups[0];
  moveTo(p, pack);
  pickupSystem.step(w, 1000);
  assert.equal(pack.available, true);
  p.hp -= 10;
  pickupSystem.step(w, 1100);
  assert.equal(p.hp, p.maxHp);
  assert.equal(pack.available, false);
  assert.equal(p.ultCharge, 0);
  assert.equal(p.pickupEffects[0].magnitude, 10);
  assert.equal(p.pickupEffects[0].instant, true);
  const dead = actor('dead');
  dead.hp = 0;
  dead.alive = false;
  const w2 = world(dead);
  moveTo(dead, w2.pickups[0]);
  pickupSystem.step(w2, 1000);
  assert.equal(dead.hp, 0);
  assert.equal(w2.pickups[0].available, true);
});
test('pickup eligibility, local range and line of sight are server controlled; exact contention ties resolve once regardless of roster order', () => {
  for (const reverse of [false, true]) {
    const a = actor('a'),
      b = actor('b', 'krecik', 1),
      w = world(...(reverse ? [b, a] : [a, b]));
    moveTo(a, w.pickups[1]);
    moveTo(b, w.pickups[1]);
    pickupSystem.step(w, 1000);
    assert.equal(a.pickupEffects.length, 1);
    assert.equal(b.pickupEffects.length, 0);
  }
  for (const override of [{ alive: false }, { connected: false }, { leap: {} }, { x: 0, z: 12 }]) {
    const p = actor(),
      w = world(p);
    moveTo(p, w.pickups[1]);
    Object.assign(p, override);
    pickupSystem.step(w, 1000);
    assert.equal(w.pickups[1].available, true);
  }
  const p = actor(),
    w = world(p);
  moveTo(p, { x: 4.3, z: 0 });
  w.map.cover = [{ id: 'divider', x: 3.8, z: 0, w: 0.1, d: 2, h: 1, kind: 'stone' }];
  pickupSystem.step(w, 1000);
  assert.equal(w.pickups[1].available, true);
});
test('damage boost multiplies actual outgoing damage before shields/reduction, expires exactly, and clears on death/reset', () => {
  const p = actor(),
    e = actor('enemy', 'krecik', 1),
    w = world(p, e);
  moveTo(p, w.pickups[1]);
  pickupSystem.step(w, 1000);
  e.shield = 5;
  e.charge = {};
  hitPlayer(w, e, 20, p.id, 1001);
  assert.equal(e.hp, e.maxHp - 8); // 20 * 1.3 * 0.5 - 5 shield
  assert.equal(p.ultCharge, 8);
  e.charge = null;
  e.shield = 0;
  e.hp = e.maxHp;
  hitPlayer(w, e, 10, p.id, 15999, true);
  assert.equal(e.hp, e.maxHp - 13);
  hitPlayer(w, e, 10, p.id, 16000);
  assert.equal(e.hp, e.maxHp - 23);
  pickupSystem.step(w, 16000);
  assert.equal(p.pickupEffects.length, 0);
  const boost = new DamageBoostPickup();
  boost.collect(p, 17000);
  hitPlayer(w, p, 1000, e.id, 17001);
  assert.equal(p.pickupEffects.length, 0);
  boost.collect(p, 18000);
  FIGHTERS.fox.reset(p);
  assert.equal(p.pickupEffects.length, 0);
});
test('melee attacks, projectiles and poison all use the same authoritative boost pipeline', () => {
  for (const character of ['krecik', 'gypsy-king', 'fox']) {
    const damage = (boosted) => {
      const p = actor('a', character),
        e = actor('enemy', 'fox', 1),
        w = world(p, e);
      Object.assign(p, { x: -5, z: -6.5, aimX: 1, aimZ: 0 });
      Object.assign(e, { x: -4, z: -6.5 });
      if (boosted) new DamageBoostPickup().collect(p, 1000);
      p.input.attack = true;
      stepCombat(w, DT, 1001);
      p.input.attack = false;
      for (let i = 1; i < 5; i++) stepCombat(w, DT, 1001 + i * 1000 * DT);
      return e.maxHp - e.hp;
    };
    const base = damage(false);
    assert.ok(base > 0);
    assert.ok(Math.abs(damage(true) - base * 1.3) < 1e-7);
  }
});
test('optional timed respawn uses the same spot and refreshes buffs without stacking; custom pickup classes are composable', () => {
  const health = new HealthPickup(12),
    boost = new DamageBoostPickup(1.5, 2000);
  assert.ok(health instanceof BasePickup);
  assert.ok(boost instanceof BasePickup);
  const system = new PickupSystem({ health, 'damage-boost': boost }),
    p = actor(),
    w = world(p);
  w.map.pickups = [{ id: 'repeat', type: 'damage-boost', x: -4, z: -6.5, respawnMs: 500 }];
  system.reset(w);
  moveTo(p, w.pickups[0]);
  system.step(w, 1000);
  assert.equal(w.pickups[0].respawnAt, 1500);
  assert.equal(system.damageMultiplier(p, 1001), 1.5);
  system.step(w, 1499);
  assert.equal(p.pickupEffects[0].expiresAt, 3000);
  system.step(w, 1500);
  assert.equal(p.pickupEffects.length, 1);
  assert.equal(p.pickupEffects[0].expiresAt, 3500);
  assert.equal(system.damageMultiplier(p, 1501), 1.5);
  assert.deepEqual({ x: w.pickups[0].x, z: w.pickups[0].z }, { x: -4, z: -6.5 });
  assert.throws(
    () => health.create({ id: 'bad', type: 'health', x: 0, z: 0, respawnMs: 0 }),
    /respawnMs/,
  );
});
test('new rounds/rematches restore both pickups and remove buffs; countdown cannot collect', () => {
  const p = actor(),
    e = actor('e', 'krecik', 1),
    w = world(p, e);
  beginMatch(w, 1000);
  assert.ok(w.pickups.every((p) => p.available));
  moveTo(p, w.pickups[1]); // updateRounds never collects; only playing combat does.
  updateRounds(w, 2000);
  assert.ok(w.pickups.every((p) => p.available));
  updateRounds(w, 4001);
  pickupSystem.step(w, 4001);
  assert.equal(w.pickups[1].available, false);
  e.alive = false;
  updateRounds(w, 4100);
  assert.equal(p.pickupEffects.length, 0);
  updateRounds(w, 7101);
  assert.ok(w.pickups.every((p) => p.available));
  beginMatch(w, 8000);
  assert.equal(p.pickupEffects.length, 0);
  assert.ok(w.pickups.every((p) => p.available));
});
