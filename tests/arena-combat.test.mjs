import assert from 'node:assert/strict';
import test from 'node:test';
import {
  stepCombat,
  POISON,
  segmentBox,
  segmentCircle,
} from '../src/games/karczmageddon/shared/combat/combat.mjs';
import { movePlayer } from '../src/games/karczmageddon/shared/physics/movement.mjs';
import { FIGHTERS, DT } from '../src/games/karczmageddon/shared/index.ts';
const player = (id, character, team, x, z, aimX = 1) => ({
  id,
  character,
  team,
  x,
  z,
  aimX,
  aimZ: 0,
  alive: true,
  connected: true,
  hp: FIGHTERS[character].maxHp,
  maxHp: FIGHTERS[character].maxHp,
  input: { attack: false },
});
const world = (players) => ({ players, projectiles: [], zones: [], counter: 0 });
test('swept collisions detect cover and players between sample endpoints', () => {
  assert.equal(segmentBox({ x: -5, z: 0 }, { x: 5, z: 0 }, { x: 0, z: 0, w: 2, d: 2 }), 0.4);
  assert.ok(segmentCircle({ x: -5, z: 0 }, { x: 5, z: 0 }, { x: 0, z: 0 }, 0.5) < 0.5);
  const a = player('a', 'fox', 0, -3, 0),
    b = player('b', 'janosik', 1, 3, 0, -1),
    w = world([a, b]);
  a.input.attack = true;
  stepCombat(w, 1, 1000);
  assert.equal(b.hp, b.maxHp);
  assert.equal(w.projectiles.length, 0);
  assert.equal(w.zones.length, 1);
});
test('bottle impact adds poison and slow; friendly characters stay unaffected', () => {
  const a = player('a', 'fox', 0, -4, -6.5),
    b = player('b', 'janosik', 1, -2, -6.5),
    w = world([a, b]);
  a.input.attack = true;
  stepCombat(w, DT, 1000);
  a.input.attack = false;
  for (let i = 1; i < 10; i++) stepCombat(w, DT, 1000 + i * DT * 1000);
  assert.ok(b.hp < b.maxHp - 12);
  assert.ok(b.poisonUntil > 1200);
  assert.ok(b.slowUntil > 1200);
  assert.equal(a.hp, a.maxHp);
  const slow = { ...b, x: -4, z: -6.5 },
    fast = { ...b, x: -4, z: -6.5, slowUntil: 0 };
  movePlayer(slow, { moveX: 1, moveZ: 0 }, DT, 1200);
  movePlayer(fast, { moveX: 1, moveZ: 0 }, DT, 1200);
  assert.ok(Math.abs((slow.x + 4) / (fast.x + 4) - 0.85) < 1e-8);
});
test('overlapping puddles from one Fox do not multiply damage and poison lingers', () => {
  const a = player('a', 'fox', 0, -5, -6.5),
    b = player('b', 'janosik', 1, -3, -6.5),
    w = world([a, b]);
  w.zones = [1, 2, 3].map((id) => ({
    id,
    x: b.x,
    z: b.z,
    radius: POISON.radius,
    ownerId: a.id,
    team: 0,
    expiresAt: 3000,
  }));
  stepCombat(w, DT, 1000);
  assert.ok(Math.abs(b.maxHp - b.hp - POISON.dps * DT) < 1e-8);
  b.x = -9;
  const hp = b.hp;
  stepCombat(w, DT, 1050);
  assert.ok(b.hp < hp);
  const after = b.hp;
  stepCombat(w, DT, 2200);
  assert.equal(b.hp, after);
});
test('held attack obeys cooldown and same-tick melee trade can knock both players out', () => {
  const a = player('a', 'janosik', 0, -4, -6.5),
    b = player('b', 'janosik', 1, -2, -6.5, -1),
    w = world([a, b]);
  a.input.attack = true;
  stepCombat(w, DT, 1000);
  const hp = b.hp;
  for (let i = 0; i < 10; i++) stepCombat(w, DT, 1000);
  assert.equal(b.hp, hp);
  assert.equal(a.attackSeq, 1);
  a.hp = b.hp = 10;
  a.nextAttackAt = b.nextAttackAt = 0;
  b.input.attack = true;
  stepCombat(w, DT, 2000);
  assert.equal(a.alive, false);
  assert.equal(b.alive, false);
});
test('melee attacks require range, aim and line of sight', () => {
  const a = player('a', 'krecik', 0, -1.7, 0),
    b = player('b', 'fox', 1, 1.7, 0),
    w = world([a, b]);
  a.input.attack = true;
  stepCombat(w, DT, 1000);
  assert.equal(b.hp, b.maxHp);
  a.x = -4;
  a.z = b.z = -6.5;
  b.x = -3;
  a.aimX = -1;
  a.nextAttackAt = 0;
  stepCombat(w, DT, 2000);
  assert.equal(b.hp, b.maxHp);
  a.aimX = 1;
  a.nextAttackAt = 0;
  stepCombat(w, DT, 3000);
  assert.equal(b.hp, b.maxHp - 25);
});

test('Fox bottles land at a near cursor, clamp distant targets and still hit intervening cover', () => {
  const make = (x = -4, z = -6.5) => ({
    id: 'fox',
    character: 'fox',
    x,
    z,
    team: 0,
    alive: true,
    hp: 100,
    maxHp: 100,
    aimX: 1,
    aimZ: 0,
    input: { attack: true, targetX: -1, targetZ: -6.5 },
  });
  const p = make(),
    w = { players: [p] };
  stepCombat(w, 1 / 30, 1000);
  p.input.attack = false;
  for (let i = 1; i < 20; i++) stepCombat(w, 1 / 30, 1000 + (i * 1000) / 30);
  assert.equal(w.zones.length, 1);
  assert.ok(Math.abs(w.zones[0].x + 1) < 1e-6);
  assert.ok(Math.abs(w.zones[0].z + 6.5) < 1e-6);
  const far = make(),
    w2 = { players: [far] };
  far.input.targetX = 1e300;
  stepCombat(w2, 1 / 30, 1000);
  far.input.attack = false;
  for (let i = 1; i < 30; i++) stepCombat(w2, 1 / 30, 1000 + (i * 1000) / 30);
  assert.ok(Math.abs(w2.zones[0].x - 4.5) < 1e-6);
  const blocked = make(-4, 0),
    w3 = { players: [blocked] };
  blocked.input.targetX = 4;
  blocked.input.targetZ = 0;
  stepCombat(w3, 1 / 30, 1000);
  blocked.input.attack = false;
  for (let i = 1; i < 20; i++) stepCombat(w3, 1 / 30, 1000 + (i * 1000) / 30);
  assert.ok(w3.zones[0].x < -1.2);
  const extreme = make(),
    w5 = { players: [extreme] };
  extreme.input.targetX = Number.MAX_VALUE;
  extreme.input.targetZ = Number.MAX_VALUE;
  stepCombat(w5, 1 / 30, 1000);
  assert.ok(w5.projectiles[0].vx > 0 && w5.projectiles[0].vz > 0);
  assert.ok(Number.isFinite(w5.projectiles[0].x));
  assert.ok(Math.abs(w5.projectiles[0].vx - w5.projectiles[0].vz) < 1e-6);
  const self = make(),
    w4 = { players: [self] };
  self.input.targetX = self.x;
  self.input.targetZ = self.z;
  stepCombat(w4, 1 / 30, 1000);
  assert.equal(w4.zones[0].x, self.x);
  assert.equal(w4.zones[0].z, self.z);
});
