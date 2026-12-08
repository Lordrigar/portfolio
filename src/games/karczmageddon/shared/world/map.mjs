export const ARENA = { width: 40, depth: 32, playerRadius: 0.46 };
export const SPAWNS = [
  { x: 0, z: 12, aimX: 0, aimZ: -1 },
  { x: 0, z: -12, aimX: 0, aimZ: 1 },
];
// Visible cover and authoritative collision share these definitions.
export const COVER = [
  { id: 'center', x: 0, z: 0, w: 2.4, d: 2.4, h: 0.85, kind: 'well' },
  ...[-1, 1].flatMap((side) => [
    { id: `wall-${side}-north`, x: side * 4.7, z: -3.4, w: 3.2, d: 1.1, h: 0.8, kind: 'stone' },
    { id: `wall-${side}-south`, x: side * 4.7, z: 3.4, w: 3.2, d: 1.1, h: 0.8, kind: 'stone' },
    { id: `barrels-${side}`, x: side * 8.5, z: side * 5.5, w: 1.7, d: 1.7, h: 1, kind: 'barrels' },
    { id: `outer-${side}-north`, x: side * 12.5, z: -9, w: 3.5, d: 1.3, h: 0.9, kind: 'stone' },
    { id: `outer-${side}-south`, x: side * 12.5, z: 9, w: 3.5, d: 1.3, h: 0.9, kind: 'stone' },
  ]),
];
// Bushes conceal but do not collide. Mirror both sides for equal access.
export const BUSHES = [-1, 1].flatMap((side) => [
  { id: `approach-${side}`, x: side * 4.2, z: side * 8.2, w: 5, d: 3.8 },
  { id: `flank-${side}`, x: side * 10, z: side * 1.5, w: 4, d: 6 },
  { id: `outer-${side}`, x: side * 15.7, z: -side * 5, w: 3.8, d: 5 },
]);

export const DEFAULT_MAP = {
  id: 'tavern-courtyard',
  name: 'Tavern Courtyard',
  arena: ARENA,
  spawns: SPAWNS,
  cover: COVER,
  bushes: BUSHES,
  pickups: [
    { id: 'center-health', type: 'health', x: -3.3, z: 0, respawnMs: null },
    { id: 'center-damage', type: 'damage-boost', x: 3.3, z: 0, respawnMs: null },
  ],
};
export const MAPS = { [DEFAULT_MAP.id]: DEFAULT_MAP };
export const mapFor = (...sources) => sources.find((source) => source?.map)?.map ?? DEFAULT_MAP;
