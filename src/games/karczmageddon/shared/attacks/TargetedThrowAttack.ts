import type { Aim, Input, Player } from '../types/contracts.ts';
import { ProjectileAttack } from './ProjectileAttack.ts';
export class TargetedThrowAttack extends ProjectileAttack {
  override readonly type = 'targetedThrow';
  override aim(p: Player, input: Input): Aim {
    if (!Number.isFinite(input.targetX) || !Number.isFinite(input.targetZ))
      return super.aim(p, input);
    const x = input.targetX! - p.x,
      z = input.targetZ! - p.z,
      range = Math.min(this.range, Math.hypot(x, z));
    return this.direction(p, { ...input, aimX: x, aimZ: z }, range);
  }
}
