import { awardUltimatePoints } from '../combat/ultimate-points.ts';
import type { CombatWorld, Hits, Player, Point } from '../types/contracts.ts';
import { mapFor } from '../world/map.mjs';
import { lineOfSight } from '../physics/queries.mjs';
export function animate(p: Player, name: string, now: number) {
  p.actionName = name;
  p.actionAt = now;
  p.actionSeq = (p.actionSeq ?? 0) + 1;
}
export function addEffect(
  world: CombatWorld,
  kind: string,
  p: Point & { aimX?: number; aimZ?: number },
  radius: number,
  now: number,
  duration = 500,
) {
  world.effects ??= [];
  world.effects.push({
    id: ++world.counter,
    kind,
    x: p.x,
    z: p.z,
    aimX: p.aimX ?? 0,
    aimZ: p.aimZ ?? 0,
    radius,
    createdAt: now,
    expiresAt: now + duration,
  });
  if (world.effects.length > 64) world.effects.shift();
}
export function radial(
  world: CombatWorld,
  p: Point & { id: string; team: Player['team'] },
  radius: number,
  damage: number,
  hits: Hits,
  ultimate = false,
) {
  for (const enemy of world.players)
    if (
      enemy.alive &&
      enemy.team !== p.team &&
      Math.hypot(enemy.x - p.x, enemy.z - p.z) <= radius + mapFor(world).arena.playerRadius &&
      lineOfSight(p, enemy)
    )
      hits.push([enemy, damage, p.id, ultimate]);
}
export interface Healing {
  heal: number;
  healRadius: number;
}
export function healArea(
  world: CombatWorld,
  target: Point,
  owner: Pick<Player, 'team'> & { id?: string; ownerId?: string },
  now: number,
  params: Healing,
) {
  const healer = world.players.find((p) => p.id === (owner.ownerId ?? owner.id));
  for (const ally of world.players)
    if (
      ally.team === owner.team &&
      ally.alive &&
      Math.hypot(ally.x - target.x, ally.z - target.z) <= params.healRadius &&
      lineOfSight(target, ally)
    ) {
      const restored = Math.max(0, Math.min(ally.maxHp - ally.hp, params.heal));
      ally.hp += restored;
      awardUltimatePoints(healer, 'healingDone', restored, now);
      ally.poisonSources?.clear();
      ally.poisonUntil = ally.slowUntil = 0;
    }
  addEffect(world, 'heal', target, params.healRadius, now);
}
