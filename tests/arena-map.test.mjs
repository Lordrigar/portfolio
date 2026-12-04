import assert from 'node:assert/strict';
import test from 'node:test';
import { ARENA, COVER, SPAWNS } from '../src/games/karczmageddon/shared/map.mjs';
test('courtyard spawns and cover leave open, mirrored routes', () => {
  assert.equal(SPAWNS.length, 2);
  assert.equal(SPAWNS[0].x, -SPAWNS[1].x);
  for (const rect of COVER) {
    assert.ok(Math.abs(rect.x) + rect.w / 2 < ARENA.width / 2);
    assert.ok(Math.abs(rect.z) + rect.d / 2 < ARENA.depth / 2);
    for (const spawn of SPAWNS) assert.ok(Math.abs(spawn.x - rect.x) > rect.w / 2 + ARENA.playerRadius || Math.abs(spawn.z - rect.z) > rect.d / 2 + ARENA.playerRadius);
  }
  for (const z of [-6.5, 6.5]) assert.ok(COVER.every(rect => Math.abs(z - rect.z) > rect.d / 2 + ARENA.playerRadius || Math.abs(rect.x) > 7));
});
