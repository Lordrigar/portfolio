export function neutralInput() {
  return {
    moveX: 0,
    moveZ: 0,
    aimX: 1,
    aimZ: 0,
    attack: false,
    fireSeq: 0,
    skillSeq: 0,
    ultSeq: 0,
  };
}
export function normalized(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return { x: 0, z: 0 };
  const length = Math.hypot(x, z);
  return length > 1 ? { x: x / length, z: z / length } : { x, z };
}
