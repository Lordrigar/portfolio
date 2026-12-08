import { BaseAbility } from './BaseAbility.ts';
import type { AbilityContext, Input, Player, Preview } from '../types/contracts.ts';
import { lineOfSight } from '../physics/queries.mjs';
import { addEffect } from './effects.ts';
export class ShieldAuraAbility extends BaseAbility<{
  duration: number;
  allyRange: number;
  shield: number;
  allyShield: number;
}> {
  readonly type = 'shieldAura';
  cast({ world, actor: p, now }: AbilityContext) {
    const kit = this.params;
    this.animate(p, 'UltimateDrink', now);
    p.ultimateUntil = now + kit.duration;
    for (const ally of world.players)
      if (
        ally.team === p.team &&
        ally.alive &&
        Math.hypot(ally.x - p.x, ally.z - p.z) <= kit.allyRange &&
        lineOfSight(p, ally)
      ) {
        ally.shield = Math.max(ally.shield ?? 0, ally === p ? kit.shield : kit.allyShield);
        ally.shieldUntil = now + kit.duration;
      }
    addEffect(world, 'shield', p, kit.allyRange, now);
  }
  expire({ actor: p, now }: AbilityContext) {
    if (p.ultimateUntil && p.ultimateUntil <= now && p.alive) this.animate(p, 'UltimateEnd', now);
  }
  preview(p: Player, input: Input): Preview {
    return {
      yaw: Math.atan2(input.aimX ?? p.aimX, input.aimZ ?? p.aimZ),
      color: '#e9a23c',
      area: { ...p, radius: this.params.allyRange },
    };
  }
}
