import type { PickupState } from '../shared/types/pickups.ts';
import type {
  CatalogPolicy,
  GameCatalog,
  MapDefinition,
  ModeInfo,
  CharacterId,
  Mode,
  MatchSettings,
  Visibility,
} from '../shared/types/catalog.ts';
import type { Server as HttpServer } from 'node:http';
import type { Socket } from 'socket.io';
import type { TelemetryOptions } from './telemetry.ts';

export type { CharacterId, Mode, MatchSettings, Visibility } from '../shared/types/catalog.ts';
export type Team = 0 | 1;
export type Phase = 'lobby' | 'countdown' | 'playing' | 'round-result' | 'results';
import type {
  ActorState,
  Input,
  Projectile,
  Zone,
  Reveal,
  Effect,
  AxeThrow,
} from '../shared/types/state.ts';
export type { Input, Projectile, Zone, Reveal, Effect, AxeThrow } from '../shared/types/state.ts';
export interface Player extends ActorState {
  character: CharacterId;
}
export interface Room {
  code: string;
  id: string;
  hostId: string | null;
  matchId: string | null;
  mode: Mode;
  visibility: Visibility;
  settings: MatchSettings;
  practice: boolean;
  phase: Phase;
  catalog: GameCatalog;
  map: MapDefinition;
  mapId: string;
  modeInfo: ModeInfo;
  testing: boolean;
  players: Player[];
  createdAt: number;
  telemetryPhase?: string;
  snapshotSeq?: number;
  scores?: [number, number];
  round?: number;
  winner?: Team | null;
  roundWinner?: Team | null;
  reason?: string;
  phaseEndsAt?: number;
  roundEndsAt?: number;
  matchEndsAt?: number;
  rematchVotes?: string[];
  pickups?: PickupState[];
  projectiles?: Projectile[];
  zones?: Zone[];
  reveals?: Reveal[];
  effects?: Effect[];
  axeThrows?: AxeThrow[];
  counter?: number;
}
// External payloads remain untrusted. Handlers narrow fields before using them.
export interface CommandPayload {
  character?: unknown;
  nickname?: unknown;
  code?: unknown;
  token?: unknown;
  gameId?: unknown;
  mapId?: unknown;
  mode?: unknown;
  visibility?: unknown;
  team?: unknown;
  playerId?: unknown;
  settings?: unknown;
}
export interface CommandResponse {
  ok: boolean;
  error?: string;
  [key: string]: unknown;
}
export interface SocketData {
  roomCode?: string | null;
  playerId?: string | null;
}
export interface ClientEvents {
  [event: string]: (payload: unknown, ack?: unknown) => void;
}
export interface ServerEvents {
  [event: string]: (payload: unknown) => void;
}
export type ArenaSocket = Socket<ClientEvents, ServerEvents, Record<string, never>, SocketData>;
export interface ArenaOptions {
  manual?: boolean;
  now?: () => number;
  telemetry?: false | TelemetryOptions;
  catalog?: CatalogPolicy;
}
export type ArenaHttpServer = HttpServer;
