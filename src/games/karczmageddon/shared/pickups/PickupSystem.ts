import type { MapDefinition } from '../types/catalog.ts';
import type { CombatWorld, Player } from '../types/contracts.ts';
import { mapFor } from '../world/map.mjs';
import { lineOfSight } from '../physics/queries.mjs';
import { PICKUPS } from './registry.ts';
import type { BasePickup } from './BasePickup.ts';
export class PickupSystem {
  constructor(readonly definitions: Readonly<Record<string, BasePickup>> = PICKUPS) {}
  reset(world: Pick<CombatWorld, 'map' | 'pickups'>) {
    const map: MapDefinition = mapFor(world);
    world.pickups = (map.pickups ?? []).map((spawn) => {
      const definition = this.definitions[spawn.type];
      if (!definition) throw Error(`Unknown pickup type: ${spawn.type}`);
      return definition.create(spawn);
    });
  }
  step(world: CombatWorld, now: number) {
    for (const player of world.players)
      player.pickupEffects = player.alive
        ? (player.pickupEffects ?? []).filter((e) => e.expiresAt > now)
        : [];
    for (const pickup of world.pickups ?? []) {
      if (!pickup.available && pickup.respawnAt !== null && now >= pickup.respawnAt) {
        pickup.available = true;
        pickup.respawnAt = null;
      }
      if (!pickup.available) continue;
      const definition = this.definitions[pickup.type];
      if (!definition) continue;
      // Closest eligible actor wins. Stable ID breaks exact ties, independent of player array order.
      const candidates = world.players.filter(
        (p) =>
          definition.canCollect(p) &&
          Math.hypot(p.x - pickup.x, p.z - pickup.z) <=
            definition.radius + mapFor(world).arena.playerRadius &&
          lineOfSight({ ...pickup, map: mapFor(world) }, p),
      );
      candidates.sort(
        (a, b) =>
          Math.hypot(a.x - pickup.x, a.z - pickup.z) - Math.hypot(b.x - pickup.x, b.z - pickup.z) ||
          a.id.localeCompare(b.id),
      );
      const collector = candidates[0];
      if (!collector) continue;
      definition.collect(collector, now);
      pickup.available = false;
      pickup.respawnAt = pickup.respawnMs ? now + pickup.respawnMs : null;
    }
  }
  damageMultiplier(player: Player, now: number): number {
    return [
      ...new Map(Object.values(this.definitions).map((d) => [d.effect.type, d.effect])).values(),
    ].reduce((value, effect) => value * effect.damageMultiplier(player, now), 1);
  }
}
export const pickupSystem = new PickupSystem();
