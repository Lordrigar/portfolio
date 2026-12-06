import { FIGHTERS, KITS } from './fighters.mjs';
export const primaryStats = p => p.character === 'janosik' && p.axeAway
  ? { ...FIGHTERS.janosik.attack, damage: KITS.janosik.fistDamage, range: KITS.janosik.fistRange, cooldown: KITS.janosik.fistCooldown }
  : FIGHTERS[p.character].attack;
export function primaryAim(p, input, attack = primaryStats(p)) {
  let x = input.aimX ?? p.aimX, z = input.aimZ ?? p.aimZ, range = attack.range;
  if (attack.kind === 'bottle' && Number.isFinite(input.targetX) && Number.isFinite(input.targetZ)) {
    x = input.targetX - p.x; z = input.targetZ - p.z;
    range = Math.min(range, Math.hypot(x, z));
  }
  const scale = Math.max(Math.abs(x), Math.abs(z));
  if (scale > 1e-6) { const length = Math.hypot(x / scale, z / scale); x = x / scale / length; z = z / scale / length; }
  else { x = p.aimX; z = p.aimZ; }
  return { aimX: x, aimZ: z, range, x: p.x + x * range, z: p.z + z * range };
}
