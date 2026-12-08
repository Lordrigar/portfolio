import { mapFor } from '../world/map.mjs';
export function segmentBox(a, b, rect, padding = 0) {
  let enter = 0,
    exit = 1;
  for (const [axis, size] of [
    ['x', 'w'],
    ['z', 'd'],
  ]) {
    const min = rect[axis] - rect[size] / 2 - padding,
      max = rect[axis] + rect[size] / 2 + padding;
    const delta = b[axis] - a[axis];
    if (Math.abs(delta) < 1e-10) {
      if (a[axis] < min || a[axis] > max) return null;
      continue;
    }
    let t1 = (min - a[axis]) / delta,
      t2 = (max - a[axis]) / delta;
    if (t1 > t2) [t1, t2] = [t2, t1];
    enter = Math.max(enter, t1);
    exit = Math.min(exit, t2);
    if (enter > exit) return null;
  }
  return enter;
}
export function segmentCircle(a, b, center, radius) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    ox = a.x - center.x,
    oz = a.z - center.z;
  const c = ox * ox + oz * oz - radius * radius;
  if (c <= 0) return 0;
  const length = dx * dx + dz * dz;
  if (length < 1e-10) return null;
  const q = ox * dx + oz * dz,
    discriminant = q * q - length * c;
  if (discriminant < 0) return null;
  const t = (-q - Math.sqrt(discriminant)) / length;
  return t >= 0 && t <= 1 ? t : null;
}
export const lineOfSight = (a, b) =>
  !mapFor(a, b).cover.some((rect) => segmentBox(a, b, rect) !== null);
