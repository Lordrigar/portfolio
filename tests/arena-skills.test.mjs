import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGHTERS, KITS, DT } from '../src/games/karczmageddon/shared/index.ts';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';
import { movePlayer } from '../src/games/karczmageddon/shared/physics/movement.mjs';
import { hitPlayer } from '../src/games/karczmageddon/shared/combat/health.ts';
import {
  beginMatch,
  updateRounds,
  resetCombatant,
} from '../src/games/karczmageddon/shared/match/rounds.mjs';
import { parseInput } from '../src/games/karczmageddon/shared/network/protocol.mjs';
const player = (id, character, x = -4, z = -6.5, team = 0) => ({
  id,
  character,
  x,
  z,
  team,
  alive: true,
  connected: true,
  hp: FIGHTERS[character].maxHp,
  maxHp: FIGHTERS[character].maxHp,
  aimX: 1,
  aimZ: 0,
  ultCharge: FIGHTERS[character].ultimate.cost,
  ultCost: FIGHTERS[character].ultimate.cost,
  input: { attack: false, skillSeq: 0, ultSeq: 0 },
});
const world = (...players) => ({ players, counter: 0 });
const cast = (p, type, target) => {
  p.input[type === 'skill' ? 'skillSeq' : 'ultSeq']++;
  if (target) Object.assign(p.input, { targetX: target.x, targetZ: target.z });
};
const ticks = (w, start, frames) => {
  for (let i = 1; i <= frames; i++) stepCombat(w, DT, start + i * 1000 * DT);
};
test('Fox heals living allies/self, cleanses poison, respects cooldown and never heals enemies or revives', () => {
  const p = player('f', 'fox'),
    ally = player('a', 'krecik', -3, -6.5),
    enemy = player('e', 'janosik', -3, -6.5, 1),
    dead = player('d', 'gypsy-king', -3, -6.5);
  ally.hp = 50;
  ally.poisonSources = new Map([['e', 5000]]);
  ally.poisonUntil = 5000;
  enemy.hp = 50;
  dead.hp = 0;
  dead.alive = false;
  const w = world(p, ally, enemy, dead);
  cast(p, 'skill', { x: -3, z: -6.5 });
  stepCombat(w, DT, 1000);
  ticks(w, 1000, 6);
  assert.ok(ally.hp > 79 && ally.hp <= 80);
  assert.equal(ally.poisonSources.size, 0);
  assert.equal(enemy.hp, 50);
  assert.equal(dead.alive, false);
  cast(p, 'skill');
  stepCombat(w, DT, 1300);
  assert.equal(w.projectiles.length, 0);
  assert.equal(p.skillReadyAt, 1000 + KITS.fox.cooldown);
  p.hp = 50;
  cast(p, 'skill', { x: p.x, z: p.z });
  stepCombat(w, DT, 11000);
  assert.equal(p.hp, 80);
});
test('Fox transformation grants temporary shields first, not HP; expiry cannot heal; ult cannot be duplicated', () => {
  const p = player('f', 'fox'),
    ally = player('a', 'krecik', -3, -6.5),
    enemy = player('e', 'janosik', -4, -6.5, 1),
    w = world(p, ally, enemy);
  enemy.ultCharge = 0;
  p.hp = 60;
  cast(p, 'ult');
  stepCombat(w, DT, 1000);
  assert.equal(p.hp, 60);
  assert.equal(p.shield, 45);
  assert.equal(ally.shield, 25);
  assert.equal(p.ultCharge, 0);
  enemy.ultCharge = 0;
  hitPlayer(w, p, 20, enemy.id, 1010);
  assert.equal(p.hp, 60);
  assert.equal(p.shield, 25);
  assert.equal(enemy.ultCharge, 0);
  cast(p, 'ult');
  stepCombat(w, DT, 1020);
  assert.equal(p.shield, 25);
  stepCombat(w, DT, 7001);
  assert.equal(p.shield, 0);
  assert.equal(p.hp, 60);
  enemy.ultCharge = 0;
  p.hp = 5;
  hitPlayer(w, p, 20, enemy.id, 7100);
  assert.equal(enemy.ultCharge, 5);
});
test('Krecik charge peels sideways once, reduces damage, can stop early and stomps once', () => {
  const p = player('k', 'krecik'),
    enemy = player('e', 'fox', -2.8, -6.5, 1),
    w = world(p, enemy);
  cast(p, 'skill');
  stepCombat(w, DT, 1000);
  assert.ok(p.charge);
  hitPlayer(w, p, 20, enemy.id, 1001);
  assert.equal(p.hp, p.maxHp - 10);
  ticks(w, 1000, 7);
  assert.notEqual(enemy.z, -6.5);
  assert.equal(enemy.hp, 92);
  const x = p.x;
  cast(p, 'skill');
  stepCombat(w, DT, 1240);
  assert.equal(p.charge, null);
  assert.equal(p.x, x);
  assert.equal(w.effects.filter((e) => e.kind === 'stomp').length, 1);
  stepCombat(w, DT, 1270);
  assert.equal(w.effects.filter((e) => e.kind === 'stomp').length, 1);
});
test('charge wall/range endings stomp, stun cancels without stomp, and leap lands with AoE', () => {
  const p = player('k', 'krecik', -3, 0),
    enemy = player('e', 'fox', -3, 4, 1),
    w = world(p, enemy);
  cast(p, 'skill');
  stepCombat(w, DT, 1000);
  ticks(w, 1000, 15);
  assert.equal(p.charge, null);
  assert.ok(w.effects.some((e) => e.kind === 'stomp'));
  p.skillReadyAt = 0;
  cast(p, 'skill');
  stepCombat(w, DT, 2000);
  p.stunUntil = 5000;
  stepCombat(w, DT, 2010);
  assert.equal(p.charge, null);
  assert.equal(w.effects.filter((e) => e.kind === 'stomp').length, 0);
  p.stunUntil = 0;
  p.actionLockUntil = 0;
  p.aimX = 0;
  p.aimZ = 1;
  enemy.x = -7;
  cast(p, 'ult', { x: -7, z: 4 });
  stepCombat(w, DT, 6000);
  assert.ok(p.leap);
  const hp = p.hp;
  hitPlayer(w, p, 20, enemy.id, 6100);
  assert.equal(p.hp, hp);
  stepCombat(w, DT, 6651);
  assert.equal(p.leap, null);
  assert.equal(p.z, 4);
  assert.equal(enemy.hp, 60);
  assert.equal(p.actionName, 'UltimateLand');
});
test('returning axe damages once per leg, supplies weaker fists, catches and blocks invalid throws', () => {
  const p = player('j', 'janosik'),
    enemy = player('e', 'krecik', -1, -6.5, 1),
    w = world(p, enemy);
  cast(p, 'skill', { x: 2, z: -6.5 });
  stepCombat(w, DT, 1000);
  assert.equal(p.axeAway, true);
  ticks(w, 1000, 40);
  assert.equal(p.axeAway, false);
  assert.equal(w.axeThrows.length, 0);
  assert.equal(enemy.hp, 145 - 22 - 18);
  p.axeAway = true;
  p.input.attack = true;
  p.nextAttackAt = 0;
  enemy.x = p.x + 1;
  stepCombat(w, DT, 2500);
  assert.equal(p.attackName, 'AttackFist');
  assert.equal(enemy.hp, 145 - 22 - 18 - 10);
  const blocked = player('b', 'janosik', -3, 0),
    w2 = world(blocked);
  cast(blocked, 'skill', { x: 3, z: 0 });
  stepCombat(w2, DT, 1000);
  assert.equal(blocked.axeAway, undefined);
  assert.equal(w2.reveals.length, 0);
});
test('Janosik ultimate grants exactly three shockwave swings, requires held axe, expires and cannot farm own ult', () => {
  const p = player('j', 'janosik'),
    enemy = player('e', 'krecik', 1, -6.5, 1),
    w = world(p, enemy);
  cast(p, 'ult');
  stepCombat(w, DT, 1000);
  assert.equal(p.echoSwings, 3);
  p.input.attack = true;
  for (const now of [1400, 2000, 2600, 3200]) stepCombat(w, DT, now);
  assert.equal(p.echoSwings, 0);
  assert.equal(w.projectiles.filter((s) => s.kind === 'echo').length, 3);
  assert.equal(p.attackName, 'AttackAxeB');
  ticks(w, 3200, 20);
  assert.equal(p.ultCharge, 0);
  p.echoSwings = 3;
  p.echoUntil = 4000;
  stepCombat(w, DT, 5000);
  assert.equal(p.echoSwings, 0);
});
test('King mist deals poison without same-owner stacking and slow requires sustained exposure', () => {
  const p = player('king', 'gypsy-king'),
    enemy = player('e', 'krecik', -4, -6.5, 1),
    w = world(p, enemy);
  cast(p, 'skill');
  stepCombat(w, DT, 1000);
  assert.ok(w.zones.length);
  assert.equal(enemy.slowUntil, undefined);
  ticks(w, 1000, 25);
  assert.ok(enemy.slowUntil > 1800);
  assert.ok(enemy.hp < 145);
  assert.ok(enemy.hp > 135);
  assert.equal(enemy.poisonSources.size, 1);
});
test('Lecture has a wind-up, cone/range/cover checks and hard 2-second stun that survives damage', () => {
  const p = player('king', 'gypsy-king'),
    enemy = player('e', 'fox', -1, -6.5, 1),
    behind = player('b', 'krecik', -6, -6.5, 1),
    w = world(p, enemy, behind);
  cast(p, 'ult');
  stepCombat(w, DT, 1000);
  assert.equal(enemy.stunUntil, undefined);
  stepCombat(w, DT, 1500);
  assert.equal(enemy.stunUntil, 3500);
  assert.equal(behind.stunUntil, undefined);
  const x = enemy.x;
  movePlayer(enemy, { moveX: 1, moveZ: 0 }, DT, 1600);
  assert.equal(enemy.x, x);
  hitPlayer(w, enemy, 5, p.id, 1600);
  assert.equal(enemy.stunUntil, 3500);
  enemy.input.attack = true;
  cast(enemy, 'skill');
  stepCombat(w, DT, 1700);
  assert.equal(enemy.attackSeq, undefined);
  assert.equal(enemy.actionSeq, undefined);
  stepCombat(w, DT, 3600);
  assert.equal(enemy.actionSeq, undefined);
  movePlayer(enemy, { moveX: 1, moveZ: 0 }, DT, 3600);
  assert.ok(enemy.x > x);
  const a = player('a', 'gypsy-king', -3, 0),
    b = player('b', 'fox', 3, 0, 1),
    w2 = world(a, b);
  cast(a, 'ult');
  stepCombat(w2, DT, 1000);
  stepCombat(w2, DT, 1501);
  assert.equal(b.stunUntil, undefined);
});
test('round reset clears abilities/hazards but retains earned charge; new match resets it', () => {
  const a = player('a', 'fox'),
    b = player('b', 'janosik', 2, -6.5, 1),
    w = world(a, b);
  beginMatch(w, 1000);
  a.ultCharge = 55;
  a.shield = 45;
  a.charge = {};
  a.axeAway = true;
  b.alive = false;
  w.reveals = [{}];
  w.axeThrows = [{}];
  w.effects = [{}];
  w.phase = 'playing';
  w.roundEndsAt = 90000;
  updateRounds(w, 1100);
  assert.equal(a.shield, 0);
  assert.equal(w.axeThrows.length, 0);
  updateRounds(w, 4200);
  assert.equal(a.ultCharge, 55);
  assert.equal(a.charge, null);
  assert.equal(a.axeAway, false);
  beginMatch(w, 5000);
  assert.equal(a.ultCharge, 0);
  resetCombatant(a);
  assert.equal(a.ultCharge, 0);
});
test('ability commands reject malformed counters and coordinates and ignore client outcomes', () => {
  const base = { seq: 1, moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, attack: false };
  assert.equal(parseInput({ ...base, skillSeq: -1 }), null);
  assert.equal(parseInput({ ...base, targetX: Infinity }), null);
  const result = parseInput({
    ...base,
    skillSeq: 2,
    ultSeq: 3,
    targetX: 99999,
    targetZ: 99999,
    ultCharge: 1000,
    stunUntil: 99999,
  });
  assert.equal(result.skillSeq, 2);
  assert.equal(result.ultCharge, undefined);
  assert.equal(result.stunUntil, undefined);
});
