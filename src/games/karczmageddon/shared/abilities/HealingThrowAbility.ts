import { BaseAbility } from './BaseAbility.ts';
import type { AbilityContext, Input, Player, Preview } from '../types/contracts.ts';
import { abilityTarget, clippedReach } from '../physics/targeting.mjs';
import { healArea, type Healing } from './effects.ts';
export class HealingThrowAbility extends BaseAbility<Healing & { range: number }> {
  readonly type = 'healingThrow';
  cast({ world, actor: p, now }: AbilityContext) {
    const target = abilityTarget(p, p.input ?? {}, this.params.range),
      distance = Math.hypot(target.x - p.x, target.z - p.z);
    this.animate(p, 'SkillToast', now);
    if (distance < 0.2) healArea(world, target, p, now, this.params);
    else
      world.projectiles.push({
        id: ++world.counter,
        ownerId: p.id,
        team: p.team as 0 | 1,
        kind: this.presentation.projectileKind ?? 'restorative',
        x: p.x,
        z: p.z,
        vx: ((target.x - p.x) / distance) * 12,
        vz: ((target.z - p.z) / distance) * 12,
        remaining: distance,
        damage: 0,
        healing: { heal: this.params.heal, healRadius: this.params.healRadius },
      });
  }
  preview(p: Player, input: Input): Preview {
    const target = abilityTarget(p, input, this.params.range),
      yaw = Math.atan2(target.x - p.x, target.z - p.z),
      length = clippedReach(p, yaw, Math.hypot(target.x - p.x, target.z - p.z), 0.12);
    const end = { x: p.x + Math.sin(yaw) * length, z: p.z + Math.cos(yaw) * length };
    return {
      yaw,
      color: '#33cb8e',
      range: { ...p, radius: this.params.range },
      area: { ...end, radius: this.params.healRadius },
      lane: { from: p, to: end, width: 0.16 },
    };
  }
}
