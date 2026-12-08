import { BaseAbility } from './BaseAbility.ts';
import type { AbilityContext, Input, Player, Preview } from '../types/contracts.ts';
import { abilityTarget } from '../physics/targeting.mjs';
import { revealAction } from '../world/visibility.mjs';
import { addEffect, radial } from './effects.ts';
export class LeapSlamAbility extends BaseAbility<{
  range: number;
  flightMs: number;
  slamRadius: number;
  slam: number;
}> {
  readonly type = 'leapSlam';
  override snapshot(p: Player) {
    return { leap: p.leap ? { ...p.leap } : null };
  }
  cast({ world, actor: p, now }: AbilityContext) {
    const target = abilityTarget(p, p.input ?? {}, this.params.range);
    this.animate(p, 'UltimateTakeoff', now);
    p.leap = {
      fromX: p.x,
      fromZ: p.z,
      x: target.x,
      z: target.z,
      startsAt: now,
      endsAt: now + this.params.flightMs,
    };
    p.ultimateUntil = now + this.params.flightMs + 500;
    addEffect(world, 'landing', target, this.params.slamRadius, now, this.params.flightMs);
  }
  override interrupt({ actor: p }: AbilityContext) {
    p.leap = null;
  }
  override reset(p: Player) {
    p.leap = null;
  }
  override update({ actor: p, world, now, hits }: AbilityContext) {
    const leap = p.leap;
    if (!leap) return;
    const alpha = Math.min(1, (now - leap.startsAt) / (leap.endsAt - leap.startsAt));
    p.x = leap.fromX + (leap.x - leap.fromX) * alpha;
    p.z = leap.fromZ + (leap.z - leap.fromZ) * alpha;
    p.vx = p.vz = 0;
    if (alpha >= 1) {
      p.leap = null;
      this.animate(p, 'UltimateLand', now);
      p.actionLockUntil = now + 400;
      radial(world, p, this.params.slamRadius, this.params.slam, hits, true);
      addEffect(world, 'slam', p, this.params.slamRadius, now, 650);
      revealAction(world, p, now);
    } else if (alpha > 0.3 && p.actionName !== this.animation('UltimateAir'))
      this.animate(p, 'UltimateAir', now);
  }
  preview(p: Player, input: Input): Preview {
    const target = abilityTarget(p, input, this.params.range);
    return {
      yaw: Math.atan2(target.x - p.x, target.z - p.z),
      color: '#e9a23c',
      range: { ...p, radius: this.params.range },
      area: { ...target, radius: this.params.slamRadius },
      lane: { from: p, to: target, width: 0.16 },
    };
  }
}
