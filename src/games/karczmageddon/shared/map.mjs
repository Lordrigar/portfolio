export const ARENA = { width: 26, depth: 18, playerRadius: 0.46 };
export const SPAWNS = [
  { x: -10, z: 0, aimX: 1, aimZ: 0 },
  { x: 10, z: 0, aimX: -1, aimZ: 0 },
];
// These rectangles are the single source for visible cover and collision.
export const COVER = [
  { id: 'center', x: 0, z: 0, w: 2.4, d: 2.4, h: 0.85, kind: 'well' },
  ...[-1, 1].flatMap(side => [
    { id: `wall-${side}-north`, x: side * 4.7, z: -3.4, w: 3.2, d: 1.1, h: 0.8, kind: 'stone' },
    { id: `wall-${side}-south`, x: side * 4.7, z: 3.4, w: 3.2, d: 1.1, h: 0.8, kind: 'stone' },
    { id: `barrels-${side}`, x: side * 8.5, z: side * 5.5, w: 1.7, d: 1.7, h: 1, kind: 'barrels' },
  ]),
];
