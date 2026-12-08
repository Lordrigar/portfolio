import { DEFAULT_MAP } from '../world/map.mjs';
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
/** @param {import('../types/catalog.ts').MapDefinition} [map] */
export function resolvePosition(x, z, radius, map = DEFAULT_MAP) {
  const { arena: ARENA, cover: COVER } = map;
  radius ??= ARENA.playerRadius;
  x = clamp(x, -ARENA.width / 2 + radius, ARENA.width / 2 - radius);
  z = clamp(z, -ARENA.depth / 2 + radius, ARENA.depth / 2 - radius);
  for (let pass = 0; pass < 3; pass++)
    for (const rect of COVER) {
      const nearX = clamp(x, rect.x - rect.w / 2, rect.x + rect.w / 2);
      const nearZ = clamp(z, rect.z - rect.d / 2, rect.z + rect.d / 2);
      const dx = x - nearX,
        dz = z - nearZ,
        distance = Math.hypot(dx, dz);
      if (distance >= radius) continue;
      if (distance > 1e-8) {
        x += (dx / distance) * (radius - distance);
        z += (dz / distance) * (radius - distance);
      } else {
        const pushX = rect.w / 2 + radius - Math.abs(x - rect.x);
        const pushZ = rect.d / 2 + radius - Math.abs(z - rect.z);
        if (pushX < pushZ) x += (x < rect.x ? -1 : 1) * pushX;
        else z += (z < rect.z ? -1 : 1) * pushZ;
      }
    }
  return { x, z };
}
