import { BasePickup } from './BasePickup.ts';
import { DamageBoostEffect } from './effects/DamageBoostEffect.ts';
export class DamageBoostPickup extends BasePickup<DamageBoostEffect> {
  readonly type = 'damage-boost';
  get hudLabel() {
    const effect = this.effect;
    return `+${Math.round((effect.multiplier - 1) * 100)}% · ${effect.durationMs / 1000}s`;
  }
  constructor(multiplier = 1.3, durationMs = 15000) {
    super(
      'Damage boost',
      '#ff4569',
      `+${Math.round((multiplier - 1) * 100)}% damage for ${durationMs / 1000}s`,
      new DamageBoostEffect(multiplier, durationMs),
    );
  }
}
