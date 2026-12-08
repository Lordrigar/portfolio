// Match the knob's physical travel: center-to-edge displacement, not direction.
export function stickInput(dx, dz, travel) {
  const distance = Math.hypot(dx, dz),
    pull = distance / Math.max(1, travel);
  if (pull < 0.16) return { x: 0, z: 0, atEdge: false };
  const scale = Math.max(travel, distance);
  return { x: dx / scale, z: dz / scale, atEdge: pull >= 1 };
}
