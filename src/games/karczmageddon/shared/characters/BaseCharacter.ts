import { ultimateEconomy } from './ultimate-config.ts';
import type { UltimateEconomy, UltimateEconomyOptions } from '../types/ultimate.ts';
import type { AbilitySnapshot, CharacterBehavior, Input, Player } from '../types/contracts.ts';
import type { BaseAbility } from '../abilities/BaseAbility.ts';
import type { BaseAttack } from '../attacks/BaseAttack.ts';
import { moveActor } from '../physics/move-actor.mjs';
import { neutralInput } from '../input/input.mjs';
import { mapFor } from '../world/map.mjs';
export interface CharacterOptions {
  id: string;
  name: string;
  role: string;
  speed: number;
  maxHp: number;
  attack: BaseAttack;
  abilities: { skill: BaseAbility<object>; ult: BaseAbility<object> };
  ultimate?: UltimateEconomyOptions;
  presentation?: {
    extraProp?: string;
    extraPropAction?: string;
    hiddenWeaponState?: string;
    locomotionPrefix?: string;
    empoweredIdle?: string;
    empoweredScale?: number;
  };
}
export abstract class BaseCharacter implements CharacterBehavior {
  abstract readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly speed: number;
  readonly maxHp: number;
  readonly attack: BaseAttack;
  readonly ultimate: Readonly<UltimateEconomy>;
  readonly abilities: CharacterOptions['abilities'];
  readonly presentation: NonNullable<CharacterOptions['presentation']>;
  constructor(options: Omit<CharacterOptions, 'id'>) {
    this.name = options.name;
    this.role = options.role;
    this.speed = options.speed;
    this.maxHp = options.maxHp;
    this.attack = options.attack;
    this.abilities = options.abilities;
    this.ultimate = ultimateEconomy(options.ultimate);
    this.presentation = options.presentation ?? {};
  }
  move(actor: Player, input: Input, dt: number, now: number) {
    moveActor(actor, input, dt, now, this.speed);
  }
  snapshotAbilities(p: Player): AbilitySnapshot {
    return Object.assign(
      {},
      ...Object.values(this.abilities).map((ability) => ability.snapshot(p)),
    );
  }
  clearAbilities(p: Player) {
    for (const ability of Object.values(this.abilities)) ability.reset(p);
    p.ultimateUntil = 0;
  }
  reset(p: Player) {
    Object.assign(p, mapFor(p).spawns[p.team ?? 0], {
      vx: 0,
      vz: 0,
      ultCost: this.ultimate.cost,
      pickupEffects: [],
      hp: this.maxHp,
      maxHp: this.maxHp,
      alive: true,
      input: neutralInput(),
      inputAt: 0,
      nextAttackAt: 0,
      attackSeq: 0,
      attackAt: 0,
      lastHitAt: 0,
      damageRevealUntil: 0,
      slowUntil: 0,
      poisonUntil: 0,
      poisonSources: new Map(),
      poisonRates: new Map(),
      mistExposure: 0,
      shield: 0,
      shieldUntil: 0,
      stunUntil: 0,
      skillReadyAt: 0,
      charge: null,
      leap: null,
      lecture: null,
      axeAway: false,
      trailUntil: 0,
      echoSwings: 0,
      echoUntil: 0,
      ultimateUntil: 0,
      actionName: '',
      actionSeq: 0,
      actionAt: 0,
      actionLockUntil: 0,
      attackName: '',
      nextTrailAt: 0,
      nextAxeRevealAt: 0,
    });
    this.clearAbilities(p);
    p.x += p.spawnOffset ?? 0;
  }
}
