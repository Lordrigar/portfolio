import { BaseAbility } from './BaseAbility.ts';
import type { AbilityContext, Input, Player, Preview } from '../types/contracts.ts';
import { mapFor } from '../world/map.mjs';
import { clippedReach } from '../physics/targeting.mjs';
export class EmpoweredAttacksAbility extends BaseAbility<{
  echoSwings: number;
  duration: number;
  echoRange: number;
  meleeRange: number;
  meleeArc: number;
}> {
  readonly type = 'empoweredAttacks';
  override snapshot(p: Player) {
    return { echoSwings: p.echoSwings ?? 0 };
  }
  protected override activeLabel(p: Player) {
    return `${p.echoSwings} swings`;
  }
  cast({ actor: p, now }: AbilityContext) {
    this.animate(p, 'UltimateActivate', now);
    p.echoSwings = this.params.echoSwings;
    p.echoUntil = p.ultimateUntil = now + this.params.duration;
  }
  override expire({ actor: p, now }: AbilityContext) {
    if (p.echoUntil <= now) p.echoSwings = 0;
  }
  override reset(p: Player) {
    p.echoSwings = p.echoUntil = 0;
  }
  preview(p: Player, input: Input): Preview {
    const yaw = Math.atan2(input.aimX ?? p.aimX, input.aimZ ?? p.aimZ),
      length = clippedReach(p, yaw, this.params.echoRange, 0.12);
    return {
      yaw,
      color: '#e9a23c',
      cone: {
        ...p,
        radius: this.params.meleeRange + mapFor(p).arena.playerRadius,
        arc: this.params.meleeArc,
      },
      lane: {
        from: p,
        to: { x: p.x + Math.sin(yaw) * length, z: p.z + Math.cos(yaw) * length },
        width: 0.4,
      },
    };
  }
}
