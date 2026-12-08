import type { Player, Point, AbilitySlot } from '../../shared/types/contracts.ts';
import type { BaseAbility } from '../../shared/abilities/BaseAbility.ts';
import { characterFor } from '../../shared/characters/catalog.ts';
import { lineOfSight } from '../../shared/physics/queries.mjs';
import type { Room } from '../types.ts';
export interface BotAbilityContext {
  actor: Player;
  room: Room;
  enemy?: Player;
  ability: BaseAbility<object>;
  now: number;
}
export abstract class BotAbilityTactic {
  abstract target(context: BotAbilityContext): Point | null;
}
export class HealingTactic extends BotAbilityTactic {
  target({ actor, room, ability }: BotAbilityContext) {
    return (
      room.players
        .filter(
          (p) =>
            p.alive &&
            p.connected &&
            p.team === actor.team &&
            p.maxHp - p.hp >= 15 &&
            Math.hypot(p.x - actor.x, p.z - actor.z) <= ability.range &&
            lineOfSight(actor, p),
        )
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null
    );
  }
}
export class ShieldTactic extends BotAbilityTactic {
  target({ actor, room, enemy }: BotAbilityContext) {
    return enemy &&
      Math.hypot(enemy.x - actor.x, enemy.z - actor.z) < 6 &&
      room.players.some(
        (p) =>
          p.alive &&
          p.team === actor.team &&
          p.hp / p.maxHp < 0.8 &&
          Math.hypot(p.x - actor.x, p.z - actor.z) < 3.5,
      )
      ? actor
      : null;
  }
}
export class OffensiveTactic extends BotAbilityTactic {
  constructor(
    readonly maxDistance?: number,
    readonly minDistance = 0,
  ) {
    super();
  }
  target({ actor, enemy, ability }: BotAbilityContext) {
    if (!enemy || !lineOfSight(actor, enemy)) return null;
    const d = Math.hypot(enemy.x - actor.x, enemy.z - actor.z);
    return d >= this.minDistance && d <= (this.maxDistance ?? ability.range) ? enemy : null;
  }
}
export class ChargeTactic extends OffensiveTactic {
  constructor() {
    super(undefined, 3);
  }
  override target(context: BotAbilityContext) {
    if (context.actor.charge)
      return context.enemy &&
        Math.hypot(context.enemy.x - context.actor.x, context.enemy.z - context.actor.z) < 2
        ? context.enemy
        : null;
    return super.target(context);
  }
}
/** Tactics are keyed by ability type, never character identity. Unknown types opt out safely. */
export class AbilityTactics {
  constructor(
    readonly tactics: Readonly<Record<string, BotAbilityTactic>> = {
      healingThrow: new HealingTactic(),
      shieldAura: new ShieldTactic(),
      charge: new ChargeTactic(),
      leapSlam: new OffensiveTactic(),
      returningWeapon: new OffensiveTactic(),
      empoweredAttacks: new OffensiveTactic(8),
      poisonTrail: new OffensiveTactic(4.5),
      coneStun: new OffensiveTactic(),
    },
  ) {}
  choose(
    actor: Player,
    room: Room,
    enemy: Player | undefined,
    now: number,
  ): { slot: AbilitySlot; target: Point } | null {
    for (const slot of ['ult', 'skill'] as const) {
      const ability = characterFor(actor.character).abilities[slot];
      if (!ability.ready(actor, now, slot)) continue;
      const target = this.tactics[ability.type]?.target({ actor, room, enemy, ability, now });
      if (target) return { slot, target };
    }
    return null;
  }
}
