import type { PickupState } from './pickups.ts';
import type { MapDefinition } from './catalog.ts';
import type {
  ActorState as Player,
  Input,
  Projectile,
  Zone,
  Reveal,
  Effect,
  AxeThrow,
} from './state.ts';
export type { ActorState as Player, Input } from './state.ts';
export type SnapshotValue =
  string | number | boolean | null | SnapshotValue[] | { [key: string]: SnapshotValue };
export type AbilitySnapshot = Record<string, SnapshotValue>;
export type AbilitySlot = 'skill' | 'ult';
export interface Point {
  x: number;
  z: number;
}
export interface Aim {
  aimX: number;
  aimZ: number;
  range: number;
  x: number;
  z: number;
}
export interface Area extends Point {
  radius: number;
  arc?: number;
}
export interface Preview {
  yaw: number;
  color: string;
  range?: Area;
  area?: Area;
  cone?: Area;
  lane?: { from: Point; to: Point; width: number };
}
export type Hits = [Player, number, string, boolean?][];
export interface CombatWorld {
  map?: MapDefinition;
  players: Player[];
  pickups?: PickupState[];
  projectiles: Projectile[];
  zones: Zone[];
  counter: number;
  reveals?: Reveal[];
  effects?: Effect[];
  axeThrows: AxeThrow[];
}
export interface AbilityContext {
  world: CombatWorld;
  actor: Player;
  now: number;
  dt: number;
  hits: Hits;
  interrupt: (actor: Player) => void;
}
export interface AbilityBehavior {
  readonly type: string;
  ready(actor: Player, now: number, slot: AbilitySlot): boolean;
  canCast(context: AbilityContext): boolean;
  cast(context: AbilityContext): void;
  update(context: AbilityContext): void;
  updateProjectiles(context: AbilityContext): void;
  expire(context: AbilityContext): void;
  interrupt(context: AbilityContext): void;
  reset(actor: Player): void;
  snapshot(actor: Player): AbilitySnapshot;
  preview(actor: Player, input: Input): Preview;
  damageMultiplier(actor: Player): number;
}
export interface AttackBehavior {
  readonly type: 'melee' | 'projectile' | 'targetedThrow';
  aim(actor: Player, input: Input): Aim;
  execute(world: CombatWorld, actor: Player, aim: Aim, hits: Hits): void;
  preview(actor: Player, input: Input): Preview;
}
export interface CharacterBehavior {
  readonly id: string;
  move(actor: Player, input: Input, dt: number, now: number): void;
  reset(actor: Player): void;
}
