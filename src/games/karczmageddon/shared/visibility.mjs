import { BUSHES } from './map.mjs';
export const REVEAL = { radius: 2.5, duration: 1500 };
export function inBush(player) {
  return BUSHES.some(bush => Math.abs(player.x - bush.x) <= bush.w / 2 && Math.abs(player.z - bush.z) <= bush.d / 2);
}
export function concealed(world, player, now) {
  return inBush(player) && !(world.reveals ?? []).some(area => area.expiresAt > now && Math.hypot(player.x - area.x, player.z - area.z) <= area.radius);
}
// Call only after a successful server-validated action, never directly from input.
export function revealAction(world, player, now) {
  world.reveals ??= [];
  world.reveals.push({ id: ++world.counter, x: player.x, z: player.z, radius: REVEAL.radius, expiresAt: now + REVEAL.duration });
  if (world.reveals.length > 64) world.reveals.shift();
}
export function canSee(world, viewer, player, now) {
  return viewer.team === player.team || !concealed(world, player, now);
}
