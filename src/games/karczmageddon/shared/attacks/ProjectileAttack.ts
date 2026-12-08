import type { Aim, CombatWorld, Player, Preview } from '../types/contracts.ts';
import { BaseAttack, spawnProjectile, type AttackOptions } from './BaseAttack.ts';
import { clippedReach } from '../physics/targeting.mjs';
export class ProjectileAttack extends BaseAttack {
  readonly type: 'projectile' | 'targetedThrow' = 'projectile';
  constructor(options: AttackOptions & { kind: string; speed: number }) {
    super(options);
    if (!(this.speed > 0)) throw new Error('Projectile speed must be positive');
  }
  protected strike(world: CombatWorld, p: Player, aim: Aim) {
    spawnProjectile(
      world,
      p,
      {
        kind: this.kind,
        speed: this.speed,
        range: this.range,
        damage: this.damage,
        piercing: this.piercing,
        impact: this.impact,
      },
      aim,
    );
  }
  protected footprint(p: Player, aim: Aim, yaw: number): Preview {
    const length = clippedReach(p, yaw, aim.range, 0.12),
      end = { x: p.x + aim.aimX * length, z: p.z + aim.aimZ * length };
    return {
      yaw,
      color: '#34bddf',
      lane: { from: p, to: end, width: 0.24 },
      ...(this.impact ? { area: { ...end, radius: this.impact.radius } } : {}),
    };
  }
}
