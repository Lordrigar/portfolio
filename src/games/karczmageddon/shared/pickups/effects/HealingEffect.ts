import { BasePickupEffect } from './BasePickupEffect.ts';
import type { Player } from '../../types/contracts.ts';
export class HealingEffect extends BasePickupEffect {
  readonly type = 'health';
  constructor(readonly amount: number) {
    super();
  }
  override canApply(player: Player) {
    return super.canApply(player) && player.hp < player.maxHp;
  }
  apply(player: Player, now: number) {
    const restored = Math.min(this.amount, player.maxHp - player.hp);
    player.hp += restored;
    // Brief confirmation, not a regeneration buff. Environmental healing earns no ultimate points.
    player.pickupEffects = [
      ...(player.pickupEffects ?? []).filter((e) => e.type !== this.type),
      {
        type: this.type,
        hudLabel: `+${Math.ceil(restored)} HP · instant`,
        label: 'HP restored',
        color: '#46ff8b',
        magnitude: restored,
        instant: true,
        startedAt: now,
        expiresAt: now + 3000,
      },
    ];
  }
}
