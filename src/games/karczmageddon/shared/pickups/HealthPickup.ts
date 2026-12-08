import { BasePickup } from './BasePickup.ts';
import { HealingEffect } from './effects/HealingEffect.ts';
export class HealthPickup extends BasePickup<HealingEffect> {
  readonly type = 'health';
  get hudLabel() {
    return `+${this.effect.amount} HP`;
  }
  constructor(amount = 40) {
    super(
      'Health pack',
      '#46ff8b',
      `Restore up to ${amount} HP instantly`,
      new HealingEffect(amount),
    );
  }
}
