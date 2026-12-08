import { mapFor } from '../../shared/world/map.mjs';
const clamp = (n, extent, halfView) =>
  Math.max(-Math.max(0, extent / 2 - halfView), Math.min(Math.max(0, extent / 2 - halfView), n));
export const CHARACTER_ZOOM = 1.12;
export const viewSign = (team) => (team === 1 ? -1 : 1);
export function screenToWorld(x, z, team) {
  const sign = viewSign(team);
  return { x: x * sign, z: z * sign };
}
export function cameraFrame(player, team, width, height) {
  const ARENA = mapFor(player).arena;
  const sign = viewSign(team),
    aspect = width / Math.max(1, height);
  const viewHeight = (aspect < 1 ? 19.5 : 15.5) / CHARACTER_ZOOM;
  const groundProjection = 24 / Math.hypot(24, 16);
  const ahead = (viewHeight * 0.18) / groundProjection;
  const x = clamp(player.x, ARENA.width, (viewHeight * aspect) / 2);
  const z = clamp(player.z - sign * ahead, ARENA.depth, viewHeight / groundProjection / 2);
  return { x, z, sign, zoom: height / viewHeight };
}
