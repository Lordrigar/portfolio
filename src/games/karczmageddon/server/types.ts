import type { Server as HttpServer } from 'node:http';
import type { Socket } from 'socket.io';
import type { FIGHTERS } from '../shared/fighters.mjs';
import type { TelemetryOptions } from './telemetry.ts';

export type CharacterId = keyof typeof FIGHTERS;
export type Team = 0 | 1;
export type Mode = '1v1' | '2v2';
export type Visibility = 'public' | 'private';
export type Phase = 'lobby' | 'countdown' | 'playing' | 'round-result' | 'results';
export interface MatchSettings { roundMinutes: number; wins: number }
export interface Input {
  seq?: number; moveX: number; moveZ: number; aimX: number; aimZ: number; attack: boolean;
  skillSeq: number; ultSeq: number; fireSeq: number;
  targetX?: number; targetZ?: number; fireAimX?: number; fireAimZ?: number; fireTargetX?: number; fireTargetZ?: number;
}
export interface Player {
  id: string; token: string; nickname: string; character: CharacterId; team: Team | null;
  ready: boolean; connected: boolean; socketId: string; sessionId: string; disconnectedAt: number;
  x: number; z: number; vx: number; vz: number; aimX: number; aimZ: number;
  hp: number; maxHp: number; alive: boolean; ultCharge: number;
  input: Input; activeInput: Input; inputAt: number; ack: number; lastSeq: number;
  lastSkillSeq: number; lastUltSeq: number; lastFireSeq: number; telemetryStale?: boolean;
  attackSeq: number; attackAt: number; lastHitAt: number; damageRevealUntil: number;
  attackName: string; attackAimX?: number; attackAimZ?: number;
  actionName: string; actionAt: number; actionSeq: number; actionLockUntil: number;
  slowUntil: number; poisonUntil: number; poisonSources: Map<string, number>; poisonRates: Map<string, number>;
  shield: number; shieldUntil: number; stunUntil: number; skillReadyAt: number; mistExposure: number;
  axeAway: boolean; echoSwings: number; echoUntil: number; ultimateUntil: number;
  trailUntil: number; nextTrailAt: number; nextAxeRevealAt: number; nextAttackAt: number; spawnOffset?: number;
  charge: { startsAt: number; endsAt: number; dx: number; dz: number; hitIds: string[] } | null;
  leap: { startsAt: number; endsAt: number; fromX: number; fromZ: number; x: number; z: number } | null;
  lecture: { at: number; dx: number; dz: number } | null;
}
interface Projectile { id: number; ownerId: string; team: Team; kind: string; x: number; z: number; vx: number; vz: number; remaining: number; damage: number; hitIds?: string[]; ultimate?: boolean }
interface Zone { id: number; ownerId: string; team: Team; kind?: string; x: number; z: number; radius: number; expiresAt: number }
interface Reveal { id: number; x: number; z: number; radius: number; expiresAt: number }
interface Effect extends Reveal { kind: string; aimX: number; aimZ: number; createdAt: number }
interface AxeThrow { id: number; ownerId: string; team: Team; x: number; z: number; targetX: number; targetZ: number; phase: string; hitIds: string[]; pauseUntil: number; expiresAt: number }
export interface Room {
  code: string; id: string; hostId: string | null; matchId: string | null;
  mode: Mode; visibility: Visibility; settings: MatchSettings; practice: boolean; phase: Phase;
  players: Player[]; createdAt: number; telemetryPhase?: string; snapshotSeq?: number;
  scores?: [number, number]; round?: number; winner?: Team | null; roundWinner?: Team | null;
  reason?: string; phaseEndsAt?: number; roundEndsAt?: number; matchEndsAt?: number; rematchVotes?: string[];
  projectiles?: Projectile[]; zones?: Zone[]; reveals?: Reveal[]; effects?: Effect[]; axeThrows?: AxeThrow[];
  counter?: number;
}
// External payloads remain untrusted. Handlers narrow fields before using them.
export interface CommandPayload {
  character?: unknown; nickname?: unknown; code?: unknown; token?: unknown;
  mode?: unknown; visibility?: unknown; team?: unknown; playerId?: unknown; settings?: unknown;
}
export interface CommandResponse { ok: boolean; error?: string; [key: string]: unknown }
export interface SocketData { roomCode?: string | null; playerId?: string | null }
export interface ClientEvents { [event: string]: (payload: unknown, ack?: unknown) => void }
export interface ServerEvents { [event: string]: (payload: unknown) => void }
export type ArenaSocket = Socket<ClientEvents, ServerEvents, Record<string, never>, SocketData>;
export interface ArenaOptions { manual?: boolean; now?: () => number; telemetry?: false | TelemetryOptions }
export type ArenaHttpServer = HttpServer;
