import { mapFor } from '../world/map.mjs';
import { FIGHTERS } from '../index.ts';
import { resolvePosition } from './collision.mjs';
export { resolvePosition } from './collision.mjs';
export function movePlayer(player, input, dt, now = 0) {
  FIGHTERS[player.character].move(player, input, dt, now);
}
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++)
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i],
        b = players[j],
        map = mapFor(a),
        ARENA = map.arena;
      if (!a.alive || !b.alive) continue;
      let dx = b.x - a.x,
        dz = b.z - a.z,
        distance = Math.hypot(dx, dz);
      if (distance >= ARENA.playerRadius * 2) continue;
      if (distance < 1e-8) {
        dx = 1;
        dz = 0;
        distance = 1;
      }
      const overlap = (ARENA.playerRadius * 2 - Math.hypot(b.x - a.x, b.z - a.z)) / 2;
      Object.assign(
        a,
        resolvePosition(
          a.x - (dx / distance) * overlap,
          a.z - (dz / distance) * overlap,
          undefined,
          map,
        ),
      );
      Object.assign(
        b,
        resolvePosition(
          b.x + (dx / distance) * overlap,
          b.z + (dz / distance) * overlap,
          undefined,
          map,
        ),
      );
    }
}
