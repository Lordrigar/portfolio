import type { PickupEffectState } from './pickups.ts';
import type { MapDefinition } from './catalog.ts';
export type Team = 0 | 1;
export interface Input {
  seq?: number;
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  attack: boolean;
  skillSeq: number;
  ultSeq: number;
  fireSeq: number;
  targetX?: number;
  targetZ?: number;
  fireAimX?: number;
  fireAimZ?: number;
  fireTargetX?: number;
  fireTargetZ?: number;
}
export interface ActorState {
  map?: MapDefinition;
  id: string;
  bot?: boolean;
  token: string;
  nickname: string;
  character: string;
  team: Team | null;
  ready: boolean;
  connected: boolean;
  socketId: string;
  sessionId: string;
  disconnectedAt: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  aimX: number;
  aimZ: number;
  hp: number;
  maxHp: number;
  lastDamagedBy?: string;
  alive: boolean;
  /** Authoritative charge points, not a percentage. */
  ultCharge: number;
  pickupEffects?: PickupEffectState[];
  ultCost?: number;
  input: Input;
  activeInput: Input;
  inputAt: number;
  ack: number;
  lastSeq: number;
  lastSkillSeq: number;
  lastUltSeq: number;
  lastFireSeq: number;
  telemetryStale?: boolean;
  attackSeq: number;
  attackAt: number;
  lastHitAt: number;
  damageRevealUntil: number;
  attackName: string;
  attackAimX?: number;
  attackAimZ?: number;
  actionName: string;
  actionAt: number;
  actionSeq: number;
  actionLockUntil: number;
  slowUntil: number;
  poisonUntil: number;
  poisonSources: Map<string, number>;
  poisonRates: Map<string, number>;
  shield: number;
  shieldUntil: number;
  stunUntil: number;
  skillReadyAt: number;
  mistExposure: number;
  axeAway: boolean;
  echoSwings: number;
  echoUntil: number;
  ultimateUntil: number;
  trailUntil: number;
  nextTrailAt: number;
  nextAxeRevealAt: number;
  nextAttackAt: number;
  spawnOffset?: number;
  charge: { startsAt: number; endsAt: number; dx: number; dz: number; hitIds: string[] } | null;
  leap: {
    startsAt: number;
    endsAt: number;
    fromX: number;
    fromZ: number;
    x: number;
    z: number;
  } | null;
  lecture: { at: number; dx: number; dz: number } | null;
}
export interface Projectile {
  id: number;
  ownerId: string;
  team: Team;
  kind: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  remaining: number;
  damage: number;
  hitIds?: string[];
  ultimate?: boolean;
  piercing?: boolean;
  impact?: { type: string; radius: number; lifetime: number };
  healing?: { heal: number; healRadius: number };
}
export interface Zone {
  id: number;
  ownerId: string;
  team: Team;
  kind?: string;
  x: number;
  z: number;
  radius: number;
  expiresAt: number;
  dps?: number;
  buildupMs?: number;
  slowMs?: number;
}
export interface Reveal {
  id: number;
  x: number;
  z: number;
  radius: number;
  expiresAt: number;
}
export interface Effect extends Reveal {
  kind: string;
  aimX: number;
  aimZ: number;
  createdAt: number;
}
export interface AxeThrow {
  kind?: string;
  id: number;
  ownerId: string;
  team: Team;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  phase: string;
  hitIds: string[];
  pauseUntil: number;
  expiresAt: number;
}
