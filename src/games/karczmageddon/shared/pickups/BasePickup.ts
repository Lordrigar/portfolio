import type { PickupSpawn, PickupState } from '../types/pickups.ts';
import type { BasePickupEffect } from './effects/BasePickupEffect.ts';
import type { Player } from '../types/contracts.ts';
export abstract class BasePickup<E extends BasePickupEffect = BasePickupEffect> {
  abstract readonly type: string;
  abstract readonly hudLabel: string;
  constructor(
    readonly label: string,
    readonly color: string,
    readonly description: string,
    readonly effect: E,
    readonly radius = 0.7,
  ) {}
  create(spawn: PickupSpawn): PickupState {
    if (spawn.respawnMs != null && (!Number.isFinite(spawn.respawnMs) || spawn.respawnMs <= 0))
      throw Error('Pickup respawnMs must be positive or null');
    return {
      ...spawn,
      available: true,
      respawnAt: null,
      label: this.label,
      hudLabel: this.hudLabel,
      color: this.color,
      description: this.description,
    };
  }
  canCollect(player: Player): boolean {
    return this.effect.canApply(player);
  }
  collect(player: Player, now: number): void {
    this.effect.apply(player, now);
  }
}
