import { timingSafeEqual } from 'node:crypto';
import { characterStats } from './character-info.mjs';
import { FIGHTERS, KITS, POISON, ULTIMATE } from '../../shared/index.ts';
import { CHARACTER_COPY } from '../../shared/characters/copy.ts';
import { MAPS } from '../../shared/world/map.mjs';
import { DEFAULT_SETTINGS, SETTING_VALUES } from '../../shared/match/rounds.mjs';
import type { CatalogPolicy, GameCatalog, ModeInfo } from '../../shared/types/catalog.ts';
import type { CharacterId, MatchSettings, Mode } from '../types.ts';
const MODES: ModeInfo[] = [
  { id: '1v1', name: '1v1 · Duel', teamSize: 1, capacity: 2, mapIds: Object.keys(MAPS) },
  { id: '2v2', name: '2v2 · Team brawl', teamSize: 2, capacity: 4, mapIds: Object.keys(MAPS) },
];
const list = (value: string | undefined) =>
  value
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean) ?? [];
export function catalogPolicyFromEnvironment(): CatalogPolicy {
  return {
    defaultMode: process.env.ARENA_DEFAULT_MODE as Mode | undefined,
    defaultMap: process.env.ARENA_DEFAULT_MAP,
    disabledCharacters: list(process.env.ARENA_DISABLED_CHARACTERS),
    testCharacters: list(process.env.ARENA_TEST_CHARACTERS),
    disabledModes: list(process.env.ARENA_DISABLED_MODES),
    testModes: list(process.env.ARENA_TEST_MODES),
    disabledMaps: list(process.env.ARENA_DISABLED_MAPS),
    testMaps: list(process.env.ARENA_TEST_MAPS),
    testToken: process.env.ARENA_TEST_TOKEN,
  };
}
// Content policy lives only on the server. Client capabilities can narrow a view,
// but cannot grant access to disabled or testing content.
export class GameCatalogService {
  private readonly policy: CatalogPolicy;
  constructor(policy: CatalogPolicy = catalogPolicyFromEnvironment()) {
    this.policy = structuredClone(policy);
    for (const [ids, known] of [
      [policy.disabledCharacters, Object.keys(FIGHTERS)],
      [policy.testCharacters, Object.keys(FIGHTERS)],
      [policy.disabledModes, MODES.map((m) => m.id)],
      [policy.testModes, MODES.map((m) => m.id)],
      [policy.disabledMaps, Object.keys(MAPS)],
      [policy.testMaps, Object.keys(MAPS)],
    ] as [string[] | undefined, string[]][]) {
      if (ids?.some((id) => !known.includes(id))) throw Error('Unknown ID in game catalog policy');
    }
    for (const values of [policy.roundMinutes, policy.wins])
      if (values && (!values.length || values.some((n) => !SETTING_VALUES.includes(n))))
        throw Error('Invalid catalog setting choices');
    if (policy.defaultMode && !MODES.some((m) => m.id === policy.defaultMode))
      throw Error('Unknown default mode');
    if (policy.defaultMap && !Object.hasOwn(MAPS, policy.defaultMap))
      throw Error('Unknown default map');
    const defaults = { ...DEFAULT_SETTINGS, ...policy.defaults };
    if (
      !(policy.roundMinutes ?? SETTING_VALUES).includes(defaults.roundMinutes) ||
      !(policy.wins ?? SETTING_VALUES).includes(defaults.wins)
    )
      throw Error('Catalog defaults must be allowed choices');
  }
  isTester(auth: unknown): boolean {
    const token =
        auth && typeof auth === 'object' ? (auth as Record<string, unknown>).testToken : undefined,
      expected = this.policy.testToken;
    if (!expected || typeof token !== 'string') return false;
    const actualBytes = Buffer.from(token),
      expectedBytes = Buffer.from(expected);
    return (
      actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes)
    );
  }
  view(auth: unknown = {}): GameCatalog {
    const testing = this.isTester(auth),
      p = this.policy;
    const supported =
      auth && typeof auth === 'object'
        ? (auth as Record<string, unknown>).supportedCharacters
        : undefined;
    const allowed = (id: string, disabled: string[] = [], tests: string[] = []) =>
      !disabled.includes(id) && (testing || !tests.includes(id));
    const characters = Object.entries(FIGHTERS)
      .filter(
        ([id]) =>
          allowed(id, p.disabledCharacters, p.testCharacters) &&
          (!Array.isArray(supported) || supported.includes(id)),
      )
      .map(([id, f]) => ({
        id: id as CharacterId,
        name: f.name,
        role: f.role,
        speed: f.speed,
        maxHp: f.maxHp,
        portrait: `/games/karczmageddon/portraits/${id}.png`,
        attack: {
          type: f.attack.type,
          damage: f.attack.damage,
          range: f.attack.range,
          cooldown: f.attack.cooldown,
          arc: f.attack.arc,
        },
        ultimate: f.ultimate,
        kit: KITS[id as CharacterId],
        stats: characterStats(id),
        copy: CHARACTER_COPY[id as CharacterId],
      }));
    const maps = Object.values(MAPS).filter((m) => allowed(m.id, p.disabledMaps, p.testMaps));
    const modes = MODES.filter((m) => allowed(m.id, p.disabledModes, p.testModes))
      .map((m) => ({ ...m, mapIds: maps.map((map) => map.id) }))
      .filter((m) => m.mapIds.length);
    return structuredClone({
      version: 1,
      game: {
        id: 'karczmageddon',
        name: 'Karczmageddon',
        description: 'Gather your friends for a round-based arena brawl.',
      },
      testing,
      characters,
      maps,
      modes,
      settings: {
        defaults: { ...DEFAULT_SETTINGS, ...p.defaults },
        roundMinutes: p.roundMinutes ?? SETTING_VALUES,
        wins: p.wins ?? SETTING_VALUES,
        visibilities: [
          { id: 'public', name: 'Public · listed' },
          { id: 'private', name: 'Private · invites' },
        ],
        defaultMode: (modes.find((m) => m.id === p.defaultMode)?.id ??
          modes[0]?.id ??
          '1v1') as Mode,
        defaultMap: maps.find((m) => m.id === p.defaultMap)?.id ?? maps[0]?.id ?? '',
      },
      balance: { poison: POISON, ultimate: ULTIMATE },
    });
  }
  settings(
    value: unknown,
    view: GameCatalog,
    previous: MatchSettings = view.settings.defaults,
  ): MatchSettings | null {
    if (value !== undefined && (!value || typeof value !== 'object' || Array.isArray(value)))
      return null;
    const patch = (value ?? {}) as Record<string, unknown>,
      settings = {
        roundMinutes: patch.roundMinutes === undefined ? previous.roundMinutes : patch.roundMinutes,
        wins: patch.wins === undefined ? previous.wins : patch.wins,
      };
    if (
      typeof settings.roundMinutes !== 'number' ||
      typeof settings.wins !== 'number' ||
      !view.settings.roundMinutes.includes(settings.roundMinutes) ||
      !view.settings.wins.includes(settings.wins)
    )
      return null;
    return settings as MatchSettings;
  }
}
