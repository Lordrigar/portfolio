import { BaseAbility } from './BaseAbility.ts';
import type { AbilityContext, Input, Player, Preview } from '../types/contracts.ts';
import { revealAction } from '../world/visibility.mjs';
export class PoisonTrailAbility extends BaseAbility<{
  duration: number;
  mistRadius: number;
  trailMs: number;
  trailDps: number;
  buildupMs: number;
  slowMs: number;
}> {
  readonly type = 'poisonTrail';
  cast({ actor: p, now }: AbilityContext) {
    this.animate(p, 'SkillMistStart', now);
    p.trailUntil = now + this.params.duration;
    p.nextTrailAt = now;
  }
  override reset(p: Player) {
    p.trailUntil = p.nextTrailAt = 0;
  }
  override onDeath({ actor: p }: AbilityContext) {
    p.trailUntil = 0;
  }
  override update({ actor: p, world, now }: AbilityContext) {
    if (!(p.trailUntil > now && now >= (p.nextTrailAt ?? 0))) return;
    p.nextTrailAt = now + 200;
    world.zones.push({
      id: ++world.counter,
      kind: 'mist',
      x: p.x,
      z: p.z,
      radius: this.params.mistRadius,
      ownerId: p.id,
      team: p.team as 0 | 1,
      expiresAt: now + this.params.trailMs,
      dps: this.params.trailDps,
      buildupMs: this.params.buildupMs,
      slowMs: this.params.slowMs,
    });
    if (world.zones.length > 64) world.zones.shift();
    revealAction(world, p, now);
  }
  preview(p: Player, input: Input): Preview {
    return {
      yaw: Math.atan2(input.aimX ?? p.aimX, input.aimZ ?? p.aimZ),
      color: '#c39ae3',
      area: { ...p, radius: this.params.mistRadius },
    };
  }
}
