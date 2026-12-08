import { mapFor } from '../world/map.mjs';
import { POISON } from '../config/balance.mjs';
import { normalized } from '../input/input.mjs';
import { resolvePosition } from './collision.mjs';
export function moveActor(player, input, dt, now = 0, baseSpeed = 4.8) {
  const map = mapFor(player),
    ARENA = map.arena;
  player.vx = 0;
  player.vz = 0;
  if (!player.alive || player.stunUntil > now || player.charge || player.leap || player.lecture)
    return;
  const aim = normalized(input.aimX, input.aimZ);
  const aimLength = Math.hypot(aim.x, aim.z);
  if (aimLength > 0.001) {
    player.aimX = aim.x / aimLength;
    player.aimZ = aim.z / aimLength;
  }
  const move = normalized(input.moveX, input.moveZ);
  const speed = baseSpeed * (player.slowUntil > now ? 1 - POISON.slow : 1);
  const step = Math.max(0, Math.min(dt, 1 / 15));
  const before = { x: player.x, z: player.z };
  const segments = Math.max(1, Math.ceil((speed * step) / (ARENA.playerRadius * 0.5)));
  for (let i = 0; i < segments; i++)
    Object.assign(
      player,
      resolvePosition(
        player.x + (move.x * speed * step) / segments,
        player.z + (move.z * speed * step) / segments,
        undefined,
        map,
      ),
    );
  if (step > 0) {
    player.vx = (player.x - before.x) / step;
    player.vz = (player.z - before.z) / step;
  }
}
