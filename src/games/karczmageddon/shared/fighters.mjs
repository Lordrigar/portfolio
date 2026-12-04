export const FIGHTERS = {
  fox: { name: 'Fox', role: 'Support', speed: 4.8, maxHp: 100 },
  krecik: { name: 'Krecik', role: 'Tank', speed: 4.2, maxHp: 145 },
  janosik: { name: 'Janosik', role: 'DPS', speed: 5, maxHp: 105 },
  'gypsy-king': { name: 'Gypsy King', role: 'Crowd control', speed: 4.6, maxHp: 110 },
};
export const TICK_RATE = 30;
export const DT = 1 / TICK_RATE;
export function neutralInput() { return { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, attack: false }; }
export function normalized(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return { x: 0, z: 0 };
  const length = Math.hypot(x, z);
  return length > 1 ? { x: x / length, z: z / length } : { x, z };
}
