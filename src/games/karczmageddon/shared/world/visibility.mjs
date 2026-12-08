import { lineOfSight } from '../physics/queries.mjs';
import { mapFor } from './map.mjs';
export const REVEAL = { radius: 2.5, duration: 1500 };
export const BUSH_VISION = 2.25;
export const DAMAGE_REVEAL_MS = 1500;
export const insideBush = (bush, p) =>
  Math.abs(p.x - bush.x) <= bush.w / 2 && Math.abs(p.z - bush.z) <= bush.d / 2;
export function inBush(player) {
  return mapFor(player).bushes.some((bush) => insideBush(bush, player));
}
export function nearbyBushVision(viewer, player) {
  return (
    viewer.alive &&
    viewer.connected !== false &&
    Math.hypot(viewer.x - player.x, viewer.z - player.z) <= BUSH_VISION &&
    mapFor(viewer, player).bushes.some(
      (bush) => insideBush(bush, viewer) && insideBush(bush, player),
    ) &&
    lineOfSight(viewer, player)
  );
}
export function concealed(world, player, now) {
  return (
    inBush(player) &&
    !(player.damageRevealUntil > now) &&
    !(world.reveals ?? []).some(
      (area) =>
        area.expiresAt > now && Math.hypot(player.x - area.x, player.z - area.z) <= area.radius,
    )
  );
}
// Call only after a successful server-validated action, never directly from input.
export function revealAction(world, player, now) {
  world.reveals ??= [];
  world.reveals.push({
    id: ++world.counter,
    x: player.x,
    z: player.z,
    radius: REVEAL.radius,
    expiresAt: now + REVEAL.duration,
  });
  if (world.reveals.length > 64) world.reveals.shift();
}
export function canSee(world, viewer, player, now) {
  return (
    viewer.team === player.team ||
    !concealed(world, player, now) ||
    nearbyBushVision(viewer, player)
  );
}
