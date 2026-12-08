import type { Aim, CombatWorld, Hits, Player, Preview } from '../types/contracts.ts';
import { BaseAttack } from './BaseAttack.ts';
import { mapFor } from '../world/map.mjs';
import { lineOfSight } from '../physics/queries.mjs';
export class MeleeAttack extends BaseAttack {
  readonly type = 'melee';
  protected strike(world: CombatWorld, p: Player, aim: Aim, hits: Hits, empowered: boolean) {
    for (const enemy of world.players) {
      if (enemy.team === p.team || !enemy.alive) continue;
      const dx = enemy.x - p.x,
        dz = enemy.z - p.z,
        d = Math.hypot(dx, dz);
      if (
        d <= this.range + mapFor(p).arena.playerRadius &&
        (d < 1e-8 ||
          (dx * aim.aimX + dz * aim.aimZ) / d >= Math.cos(((this.arc / 2) * Math.PI) / 180)) &&
        lineOfSight(p, enemy)
      )
        hits.push([enemy, this.damage, p.id, empowered]);
    }
  }
  protected footprint(p: Player, _aim: Aim, yaw: number): Preview {
    return {
      yaw,
      color: '#34bddf',
      cone: { ...p, radius: this.range + mapFor(p).arena.playerRadius, arc: this.arc },
    };
  }
}
