import assert from 'node:assert/strict';
import test from 'node:test';
import { stepCombat, POISON, segmentBox, segmentCircle } from '../src/games/karczmageddon/shared/combat.mjs';
import { movePlayer } from '../src/games/karczmageddon/shared/movement.mjs';
import { FIGHTERS, DT } from '../src/games/karczmageddon/shared/fighters.mjs';
const player = (id, character, team, x, z, aimX = 1) => ({ id, character, team, x, z, aimX, aimZ: 0, alive: true, connected: true, hp: FIGHTERS[character].maxHp, maxHp: FIGHTERS[character].maxHp, input: { attack: false } });
const world = players => ({ players, projectiles: [], zones: [], counter: 0 });
test('swept collisions detect cover and players between sample endpoints', () => {
  assert.equal(segmentBox({ x: -5, z: 0 }, { x: 5, z: 0 }, { x: 0, z: 0, w: 2, d: 2 }), 0.4);
  assert.ok(segmentCircle({ x: -5, z: 0 }, { x: 5, z: 0 }, { x: 0, z: 0 }, 0.5) < 0.5);
  const a = player('a', 'fox', 0, -3, 0), b = player('b', 'janosik', 1, 3, 0, -1), w = world([a, b]);
  a.input.attack = true; stepCombat(w, 1, 1000);
  assert.equal(b.hp, b.maxHp); assert.equal(w.projectiles.length, 0); assert.equal(w.zones.length, 1);
});
test('bottle impact adds poison and slow; friendly characters stay unaffected', () => {
  const a = player('a', 'fox', 0, -4, -6.5), b = player('b', 'janosik', 1, -2, -6.5), w = world([a, b]);
  a.input.attack = true; stepCombat(w, DT, 1000); a.input.attack = false;
  for (let i = 1; i < 10; i++) stepCombat(w, DT, 1000 + i * DT * 1000);
  assert.ok(b.hp < b.maxHp - 12); assert.ok(b.poisonUntil > 1200); assert.ok(b.slowUntil > 1200);
  assert.equal(a.hp, a.maxHp);
  const slow = { ...b, x: -4, z: -6.5 }, fast = { ...b, x: -4, z: -6.5, slowUntil: 0 };
  movePlayer(slow, { moveX: 1, moveZ: 0 }, DT, 1200); movePlayer(fast, { moveX: 1, moveZ: 0 }, DT, 1200);
  assert.ok(Math.abs((slow.x + 4) / (fast.x + 4) - 0.85) < 1e-8);
});
test('overlapping puddles from one Fox do not multiply damage and poison lingers', () => {
  const a = player('a', 'fox', 0, -5, -6.5), b = player('b', 'janosik', 1, -3, -6.5), w = world([a, b]);
  w.zones = [1, 2, 3].map(id => ({ id, x: b.x, z: b.z, radius: POISON.radius, ownerId: a.id, team: 0, expiresAt: 3000 }));
  stepCombat(w, DT, 1000);
  assert.ok(Math.abs(b.maxHp - b.hp - POISON.dps * DT) < 1e-8);
  b.x = -9; const hp = b.hp; stepCombat(w, DT, 1050); assert.ok(b.hp < hp);
  const after = b.hp; stepCombat(w, DT, 2200); assert.equal(b.hp, after);
});
test('held attack obeys cooldown and same-tick melee trade can knock both players out', () => {
  const a = player('a', 'janosik', 0, -4, -6.5), b = player('b', 'janosik', 1, -2, -6.5, -1), w = world([a, b]);
  a.input.attack = true; stepCombat(w, DT, 1000); const hp = b.hp;
  for (let i = 0; i < 10; i++) stepCombat(w, DT, 1000);
  assert.equal(b.hp, hp); assert.equal(a.attackSeq, 1);
  a.hp = b.hp = 10; a.nextAttackAt = b.nextAttackAt = 0; b.input.attack = true;
  stepCombat(w, DT, 2000); assert.equal(a.alive, false); assert.equal(b.alive, false);
});
test('melee attacks require range, aim and line of sight', () => {
  const a = player('a', 'krecik', 0, -1.7, 0), b = player('b', 'fox', 1, 1.7, 0), w = world([a, b]);
  a.input.attack = true; stepCombat(w, DT, 1000); assert.equal(b.hp, b.maxHp);
  a.x = -4; a.z = b.z = -6.5; b.x = -3; a.aimX = -1; a.nextAttackAt = 0;
  stepCombat(w, DT, 2000); assert.equal(b.hp, b.maxHp);
  a.aimX = 1; a.nextAttackAt = 0; stepCombat(w, DT, 3000); assert.equal(b.hp, b.maxHp - 25);
});
