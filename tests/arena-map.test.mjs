import assert from 'node:assert/strict';
import test from 'node:test';
import { ARENA, COVER, SPAWNS } from '../src/games/karczmageddon/shared/world/map.mjs';
test('courtyard spawns and cover leave open, mirrored routes', () => {
  assert.equal(SPAWNS.length, 2);
  assert.equal(SPAWNS[0].z, -SPAWNS[1].z);
  for (const rect of COVER) {
    assert.ok(Math.abs(rect.x) + rect.w / 2 < ARENA.width / 2);
    assert.ok(Math.abs(rect.z) + rect.d / 2 < ARENA.depth / 2);
    for (const spawn of SPAWNS)
      assert.ok(
        Math.abs(spawn.x - rect.x) > rect.w / 2 + ARENA.playerRadius ||
          Math.abs(spawn.z - rect.z) > rect.d / 2 + ARENA.playerRadius,
      );
  }
  for (const z of [-6.5, 6.5])
    assert.ok(
      COVER.every(
        (rect) => Math.abs(z - rect.z) > rect.d / 2 + ARENA.playerRadius || Math.abs(rect.x) > 7,
      ),
    );
});

const { movePlayer, resolvePosition } =
  await import('../src/games/karczmageddon/shared/physics/movement.mjs');
test('movement normalizes diagonals, blocks cover and slides along walls', () => {
  const make = () => ({ x: -10, z: 0, character: 'fox', alive: true });
  const a = make(),
    b = make();
  movePlayer(a, { moveX: 1, moveZ: 0 }, 1 / 30);
  movePlayer(b, { moveX: 1, moveZ: 1 }, 1 / 30);
  assert.ok(Math.abs(Math.hypot(a.x + 10, a.z) - Math.hypot(b.x + 10, b.z)) < 1e-6);
  const c = { ...make(), x: -2, z: 0 };
  for (let i = 0; i < 100; i++) movePlayer(c, { moveX: 1, moveZ: 0 }, 1 / 30);
  assert.ok(c.x <= -1.2 - ARENA.playerRadius + 1e-8);
  const fixed = resolvePosition(0, 0);
  assert.ok(
    Math.abs(fixed.x) >= 1.2 + ARENA.playerRadius || Math.abs(fixed.z) >= 1.2 + ARENA.playerRadius,
  );
  for (let i = 0; i < 500; i++) movePlayer(c, { moveX: -1, moveZ: 1 }, 1 / 30);
  assert.ok(
    c.x >= -ARENA.width / 2 + ARENA.playerRadius && c.z <= ARENA.depth / 2 - ARENA.playerRadius,
  );
});
test('aim is independent of movement and invalid vectors cannot create NaN', () => {
  const p = { x: -10, z: 0, character: 'fox', alive: true, aimX: 1, aimZ: 0 };
  movePlayer(p, { moveX: NaN, moveZ: Infinity, aimX: 0, aimZ: -1 }, 1 / 30);
  assert.equal(p.x, -10);
  assert.equal(p.aimZ, -1);
  p.alive = false;
  movePlayer(p, { moveX: 1, moveZ: 0 }, 1 / 30);
  assert.equal(p.x, -10);
});
