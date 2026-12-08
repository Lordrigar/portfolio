import { HealthPickup } from './HealthPickup.ts';
import { DamageBoostPickup } from './DamageBoostPickup.ts';
import type { BasePickup } from './BasePickup.ts';
export const PICKUPS: Readonly<Record<string, BasePickup>> = Object.freeze({
  health: new HealthPickup(),
  'damage-boost': new DamageBoostPickup(),
});
