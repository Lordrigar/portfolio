import { ARENA, COVER } from './map.mjs';
import { FIGHTERS, POISON, normalized } from './fighters.mjs';
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function resolvePosition(x, z, radius = ARENA.playerRadius) {
  x = clamp(x, -ARENA.width / 2 + radius, ARENA.width / 2 - radius);
  z = clamp(z, -ARENA.depth / 2 + radius, ARENA.depth / 2 - radius);
  for (let pass = 0; pass < 3; pass++) for (const rect of COVER) {
    const nearX = clamp(x, rect.x - rect.w / 2, rect.x + rect.w / 2);
    const nearZ = clamp(z, rect.z - rect.d / 2, rect.z + rect.d / 2);
    const dx = x - nearX, dz = z - nearZ, distance = Math.hypot(dx, dz);
    if (distance >= radius) continue;
    if (distance > 1e-8) { x += dx / distance * (radius - distance); z += dz / distance * (radius - distance); }
    else {
      const pushX = rect.w / 2 + radius - Math.abs(x - rect.x);
      const pushZ = rect.d / 2 + radius - Math.abs(z - rect.z);
      if (pushX < pushZ) x += (x < rect.x ? -1 : 1) * pushX;
      else z += (z < rect.z ? -1 : 1) * pushZ;
    }
  }
  return { x, z };
}
export function movePlayer(player, input, dt, now = 0) {
  player.vx = 0; player.vz = 0;
  if (!player.alive || player.stunUntil > now || player.charge || player.leap || player.lecture) return;
  const aim = normalized(input.aimX, input.aimZ);
  const aimLength = Math.hypot(aim.x, aim.z);
  if (aimLength > 0.001) { player.aimX = aim.x / aimLength; player.aimZ = aim.z / aimLength; }
  const move = normalized(input.moveX, input.moveZ);
  const speed = (FIGHTERS[player.character]?.speed ?? FIGHTERS.fox.speed) * (player.slowUntil > now ? 1-POISON.slow : 1);
  const step = Math.max(0, Math.min(dt, 1 / 15));
  const before = { x: player.x, z: player.z };
  const segments = Math.max(1, Math.ceil(speed * step / (ARENA.playerRadius * 0.5)));
  for (let i = 0; i < segments; i++) Object.assign(player, resolvePosition(player.x + move.x * speed * step / segments, player.z + move.z * speed * step / segments));
  if (step > 0) { player.vx = (player.x - before.x) / step; player.vz = (player.z - before.z) / step; }
}
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
    const a = players[i], b = players[j];
    if (!a.alive || !b.alive) continue;
    let dx = b.x - a.x, dz = b.z - a.z, distance = Math.hypot(dx, dz);
    if (distance >= ARENA.playerRadius * 2) continue;
    if (distance < 1e-8) { dx = 1; dz = 0; distance = 1; }
    const overlap = (ARENA.playerRadius * 2 - Math.hypot(b.x - a.x, b.z - a.z)) / 2;
    Object.assign(a, resolvePosition(a.x - dx / distance * overlap, a.z - dz / distance * overlap));
    Object.assign(b, resolvePosition(b.x + dx / distance * overlap, b.z + dz / distance * overlap));
  }
}
