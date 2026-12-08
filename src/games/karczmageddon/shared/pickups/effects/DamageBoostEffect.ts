import { BasePickupEffect } from './BasePickupEffect.ts';
import type { Player } from '../../types/contracts.ts';
export class DamageBoostEffect extends BasePickupEffect {
  readonly type = 'damage-boost';
  constructor(
    readonly multiplier: number,
    readonly durationMs: number,
  ) {
    super();
  }
  apply(player: Player, now: number) {
    // Refresh, never stack. This also supports a future respawning pickup mode.
    player.pickupEffects = [
      ...(player.pickupEffects ?? []).filter((e) => e.type !== this.type),
      {
        type: this.type,
        hudLabel: `+${Math.round((this.multiplier - 1) * 100)}% damage`,
        label: 'Damage boost',
        color: '#ff4569',
        magnitude: this.multiplier,
        instant: false,
        startedAt: now,
        expiresAt: now + this.durationMs,
      },
    ];
  }
  override damageMultiplier(player: Player, now: number) {
    return (
      player.pickupEffects?.find((e) => e.type === this.type && e.expiresAt > now)?.magnitude ?? 1
    );
  }
}
