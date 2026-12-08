import { mapFor } from '../world/map.mjs';
import { resolvePosition } from './collision.mjs';
import { segmentBox } from './queries.mjs';
export function abilityTarget(p, input, range) {
  const dx = Number.isFinite(input.targetX) ? input.targetX - p.x : p.aimX * range;
  const dz = Number.isFinite(input.targetZ) ? input.targetZ - p.z : p.aimZ * range;
  const length = Math.hypot(dx, dz),
    scale = length > range ? range / length : 1;
  return resolvePosition(p.x + dx * scale, p.z + dz * scale, undefined, mapFor(p));
}
export function clippedReach(p, yaw, range, padding = 0) {
  const { arena: ARENA, cover: COVER } = mapFor(p);
  const end = { x: p.x + Math.sin(yaw) * range, z: p.z + Math.cos(yaw) * range };
  let fraction = 1;
  for (const wall of COVER) {
    const t = segmentBox(p, end, wall, padding);
    if (t !== null) fraction = Math.min(fraction, t);
  }
  for (const [axis, extent] of [
    ['x', ARENA.width],
    ['z', ARENA.depth],
  ]) {
    const delta = end[axis] - p[axis];
    if (delta > 0) fraction = Math.min(fraction, (extent / 2 - p[axis]) / delta);
    else if (delta < 0) fraction = Math.min(fraction, (-extent / 2 - p[axis]) / delta);
  }
  return Math.max(0, range * fraction);
}
