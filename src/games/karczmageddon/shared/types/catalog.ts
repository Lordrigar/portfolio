import type { PickupSpawn } from './pickups.ts';
import type { UltimateEconomy } from './ultimate.ts';
import type { FIGHTERS } from '../characters/registry.ts';
export type CharacterId = keyof typeof FIGHTERS;
export type Mode = '1v1' | '2v2';
export type Visibility = 'public' | 'private';
export interface MatchSettings {
  roundMinutes: number;
  wins: number;
}
export interface MapDefinition {
  id: string;
  name: string;
  arena: { width: number; depth: number; playerRadius: number };
  spawns: { x: number; z: number; aimX: number; aimZ: number }[];
  cover: { id: string; x: number; z: number; w: number; d: number; h: number; kind: string }[];
  pickups?: PickupSpawn[];
  bushes: { id: string; x: number; z: number; w: number; d: number }[];
}
export interface CharacterInfo {
  id: CharacterId;
  name: string;
  role: string;
  speed: number;
  maxHp: number;
  portrait: string;
  attack: { type: string; damage: number; range: number; cooldown: number; arc: number };
  stats: { attack: string[]; skill: string[]; ultimate: string[] };
  ultimate: UltimateEconomy;
  kit: Record<string, string | number>;
  copy: {
    icon: string;
    intro: string;
    basic: string;
    skill: string;
    ultimate: string;
    tip: string;
  };
}
export interface ModeInfo {
  id: Mode;
  name: string;
  teamSize: number;
  capacity: number;
  mapIds: string[];
}
export interface GameCatalog {
  version: 1;
  game: { id: string; name: string; description: string };
  testing: boolean;
  characters: CharacterInfo[];
  maps: MapDefinition[];
  modes: ModeInfo[];
  settings: {
    defaults: MatchSettings;
    roundMinutes: number[];
    wins: number[];
    visibilities: { id: Visibility; name: string }[];
    defaultMode: Mode;
    defaultMap: string;
  };
  balance: {
    ultimate: {
      defaultCost: number;
      passivePerSecond: number;
      rewards: UltimateEconomy['rewards'];
    };
    poison: { radius: number; lifetime: number; linger: number; dps: number; slow: number };
  };
}
export interface CatalogPolicy {
  disabledCharacters?: string[];
  testCharacters?: string[];
  disabledModes?: string[];
  testModes?: string[];
  disabledMaps?: string[];
  testMaps?: string[];
  testToken?: string;
  defaultMode?: Mode;
  defaultMap?: string;
  defaults?: Partial<MatchSettings>;
  roundMinutes?: number[];
  wins?: number[];
}
