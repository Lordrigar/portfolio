import { BotManager } from './bots/BotManager.ts';
import { pickupSystem } from '../shared/pickups/PickupSystem.ts';
import { GameCatalogService } from './catalog/GameCatalog.ts';
import { characterFor } from '../shared/characters/catalog.ts';
import { capacity, teamSize, startProblem, resetReadiness } from '../shared/match/lobby.mjs';
import { createTelemetry } from './telemetry.ts';
import { validClientSummary } from '../shared/network/telemetry.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { Server } from 'socket.io';
import { DT, neutralInput } from '../shared/index.ts';
import {
  activeMatch,
  beginMatch,
  finishMatch,
  resetCombatant,
  updateRounds,
} from '../shared/match/rounds.mjs';
import { canSee, concealed } from '../shared/world/visibility.mjs';
import { stepCombat } from '../shared/combat/combat.mjs';
import { movePlayer, separatePlayers } from '../shared/physics/movement.mjs';
import {
  SOCKET_PATH,
  MAX_PLAYERS,
  RECONNECT_MS,
  validCharacter as checkCharacter,
  cleanNickname,
  parseInput,
} from '../shared/network/protocol.mjs';

import type {
  ArenaHttpServer,
  ArenaOptions,
  ArenaSocket,
  CharacterId,
  ClientEvents,
  CommandPayload,
  CommandResponse,
  MatchSettings,
  Mode,
  Player,
  Room,
  ServerEvents,
  SocketData,
  Team,
  Visibility,
} from './types.ts';
const validCharacter = (value: unknown): value is CharacterId => checkCharacter(value);
const validMode = (value: unknown): value is Mode => value === '1v1' || value === '2v2';
const validVisibility = (value: unknown): value is Visibility =>
  value === 'public' || value === 'private';
export function attachArenaServer(httpServer: ArenaHttpServer, options: ArenaOptions = {}) {
  const catalogService = new GameCatalogService(options.catalog);
  const io = new Server<ClientEvents, ServerEvents, Record<string, never>, SocketData>(httpServer, {
    path: SOCKET_PATH,
    transports: ['websocket'],
    maxHttpBufferSize: 16_384,
    serveClient: false,
  });
  const rooms = new Map<string, Room>();
  const telemetry =
    options.telemetry === false || (options.manual && !options.telemetry)
      ? null
      : createTelemetry(options.telemetry ?? {});
  let tickAt = performance.now();
  const event = (
    type: string,
    room?: Room,
    p?: Player | null,
    data: Record<string, unknown> = {},
  ) => telemetry?.record(type, data, room, p);
  const transition = (room: Room) => {
    const key = `${room.phase}:${room.round ?? 0}`;
    if (key !== room.telemetryPhase) {
      room.telemetryPhase = key;
      event('phase', room, null, { winner: room.winner ?? null, reason: room.reason ?? '' });
    }
  };
  const clock = options.now ?? Date.now;
  const fail = (message: string) => ({ ok: false, error: message });
  const publicPlayer = (p: Player) => ({
    id: p.id,
    nickname: p.nickname,
    character: p.character,
    team: p.team,
    x: p.x,
    z: p.z,
    aimX: p.aimX,
    aimZ: p.aimZ,
    vx: p.vx,
    vz: p.vz,
    hp: p.hp,
    maxHp: p.maxHp,
    alive: p.alive,
    ready: p.ready,
    connected: p.connected,
    bot: Boolean(p.bot),
    ack: p.ack,
    skillAck: p.lastSkillSeq,
    ultAck: p.lastUltSeq,
    actionLockUntil: p.actionLockUntil ?? 0,
    attackSeq: p.attackSeq ?? 0,
    attackAt: p.attackAt ?? 0,
    slowUntil: p.slowUntil ?? 0,
    poisonUntil: p.poisonUntil ?? 0,
    lastHitAt: p.lastHitAt ?? 0,
    attackName: p.attackName ?? '',
    attackAimX: p.attackAimX ?? p.aimX,
    attackAimZ: p.attackAimZ ?? p.aimZ,
    actionName: p.actionName ?? '',
    actionAt: p.actionAt ?? 0,
    actionSeq: p.actionSeq ?? 0,
    shield: p.shield ?? 0,
    shieldUntil: p.shieldUntil ?? 0,
    ultCharge: p.ultCharge ?? 0,
    ultCost: characterFor(p.character).ultimate.cost,
    pickupEffects: p.pickupEffects ?? [],
    skillReadyAt: p.skillReadyAt ?? 0,
    stunUntil: p.stunUntil ?? 0,
    mistExposure: p.mistExposure ?? 0,
    ultimateUntil: p.ultimateUntil ?? 0,
    ...characterFor(p.character).snapshotAbilities(p),
    now: clock(),
  });
  const visiblePlayer = (room: Room, viewer: Player, p: Player, now: number) =>
    canSee(room, viewer, p, now)
      ? {
          ...publicPlayer(p),
          visible: true,
          concealed: viewer.team === p.team && concealed(room, p, now),
        }
      : {
          id: p.id,
          nickname: p.nickname,
          character: p.character,
          team: p.team,
          ready: p.ready,
          connected: p.connected,
          bot: Boolean(p.bot),
          visible: false,
        };
  const state = (room: Room, viewer: Player, includeCatalog = true) => ({
    mapId: room.mapId,
    modeInfo: room.modeInfo,
    testing: room.testing,
    ...(includeCatalog ? { catalog: room.catalog, map: room.map } : {}),
    code: room.code,
    hostId: room.hostId,
    mode: room.mode,
    visibility: room.visibility,
    settings: room.settings,
    startProblem: startProblem(room, { rematch: room.phase === 'results' }),
    snapshotSeq: room.snapshotSeq ?? 0,
    practice: Boolean(room.practice),
    phase: room.phase,
    now: clock(),
    players: room.players.map((p) => visiblePlayer(room, viewer, p, clock())),
    scores: room.scores ?? [0, 0],
    round: room.round ?? 0,
    winner: room.winner ?? null,
    roundWinner: room.roundWinner ?? null,
    reason: room.reason ?? '',
    phaseEndsAt: room.phaseEndsAt ?? 0,
    roundEndsAt: room.roundEndsAt ?? 0,
    matchEndsAt: room.matchEndsAt ?? 0,
    rematchVotes: room.rematchVotes ?? [],
    pickups: room.pickups ?? [],
  });
  const broadcast = (room: Room) => {
    transition(room);
    for (const viewer of room.players)
      if (viewer.connected && !viewer.bot)
        io.sockets.sockets.get(viewer.socketId)?.emit('room:state', state(room, viewer));
  };
  const metrics = () => ({
    rooms: rooms.size,
    players: [...rooms.values()].reduce((sum, room) => sum + room.players.length, 0),
    capacity: MAX_PLAYERS,
  });
  const resetPlayer = (p: Player, team: Team | null) => {
    p.team = team;
    resetCombatant(p);
  };
  function createPlayer(
    character: CharacterId,
    nickname: unknown,
    team: Team | null,
    map: Room['map'],
  ): Player {
    const player = {
      id: randomUUID(),
      token: randomBytes(24).toString('hex'),
      nickname: cleanNickname(nickname),
      character,
      team,
      map,
      ready: false,
      connected: false,
      socketId: '',
      sessionId: '',
      disconnectedAt: 0,
      ultCharge: 0,
      ack: 0,
      lastSeq: 0,
      lastSkillSeq: 0,
      lastUltSeq: 0,
      lastFireSeq: 0,
      activeInput: neutralInput(),
    };
    resetCombatant(player);
    // The shared JavaScript initializer adds the combat fields in place.
    return player as Player;
  }
  const roomFor = (socket: ArenaSocket) =>
    socket.data.roomCode ? rooms.get(socket.data.roomCode) : undefined;
  const playerFor = (socket: ArenaSocket) =>
    roomFor(socket)?.players.find((p) => p.id === socket.data.playerId && p.socketId === socket.id);
  function transferHost(room: Room) {
    if (room.players.some((p) => p.id === room.hostId && p.connected && !p.bot)) return;
    const next = room.players.find((p) => p.connected && !p.bot);
    if (next && room.hostId !== next.id) {
      room.hostId = next.id;
      resetReadiness(room);
      event('host-transfer', room);
    }
  }
  function abortCountdown(room: Room) {
    if (room.phase === 'countdown') {
      room.phase = 'lobby';
      room.phaseEndsAt = 0;
      room.projectiles = [];
      room.zones = [];
      room.reveals = [];
      room.effects = [];
      room.axeThrows = [];
      room.players.forEach(resetCombatant);
      resetReadiness(room);
    }
  }
  function leave(socket: ArenaSocket, disconnected = false) {
    const room = roomFor(socket),
      player = playerFor(socket);
    if (!room || !player) return;
    socket.leave(room.code);
    socket.data.roomCode = null;
    socket.data.playerId = null;
    player.input = neutralInput();
    player.vx = player.vz = 0;
    event(disconnected ? 'disconnect' : 'leave', room, player);
    if (!disconnected) telemetry?.retire(room, player);
    if (disconnected) {
      player.connected = false;
      player.disconnectedAt = clock();
      resetReadiness(room);
      abortCountdown(room);
    } else {
      abortCountdown(room);
      if (activeMatch(room))
        finishMatch(
          room,
          room.players.find((p) => p.team !== player.team && p.connected)?.team ?? null,
          'forfeit',
        );
      room.players = room.players.filter((p) => p !== player);
      resetReadiness(room);
    }
    transferHost(room);
    if (!room.players.some((p) => !p.bot)) rooms.delete(room.code);
    else broadcast(room);
  }
  function adopt(socket: ArenaSocket, room: Room, player: Player) {
    if (player.socketId && player.socketId !== socket.id) {
      const previous = io.sockets.sockets.get(player.socketId);
      if (previous) {
        previous.data.playerId = null;
        previous.disconnect(true);
      }
    }
    if (player.sessionId) telemetry?.retire(room, player);
    player.sessionId = randomUUID();
    player.socketId = socket.id;
    player.connected = true;
    player.disconnectedAt = 0;
    player.input = neutralInput();
    player.inputAt = 0;
    player.lastSeq = player.ack = player.lastSkillSeq = player.lastUltSeq = player.lastFireSeq = 0;
    socket.data.roomCode = room.code;
    socket.data.playerId = player.id;
    if (room.phase === 'lobby') resetReadiness(room);
    transferHost(room);
    socket.join(room.code);
    event('join-or-resume', room, player);
    broadcast(room);
    return { ok: true, playerId: player.id, token: player.token, room: state(room, player) };
  }
  io.on('connection', (socket) => {
    const clientCatalog = catalogService.view(socket.handshake.auth);
    const canEnter = (room: Room) =>
      (!room.testing || clientCatalog.testing) &&
      clientCatalog.modes.some((m) => m.id === room.mode) &&
      clientCatalog.maps.some((m) => m.id === room.mapId) &&
      room.catalog.characters.every((c) =>
        clientCatalog.characters.some((available) => available.id === c.id),
      );
    const availableCharacter = (id: unknown, room?: Room): id is CharacterId =>
      validCharacter(id) &&
      clientCatalog.characters.some((c) => c.id === id) &&
      (!room || room.catalog.characters.some((c) => c.id === id));
    let inputCount = 0,
      commandCount = 0,
      windowAt = clock(),
      telemetryAt = -Infinity,
      telemetryCount = 0,
      telemetryWindow = clock();
    function allowed(kind: 'input' | 'command') {
      const now = clock();
      if (now - windowAt >= 1000) {
        windowAt = now;
        inputCount = commandCount = 0;
      }
      return kind === 'input' ? ++inputCount <= 90 : ++commandCount <= 12;
    }
    function command(name: string, handler: (payload: CommandPayload) => CommandResponse) {
      socket.on(name, (payload, ack) => {
        if (typeof ack !== 'function') return;
        if (!allowed('command')) {
          telemetry?.totals.inc('commandRateLimited');
          return ack(fail('Too many requests. Try again shortly.'));
        }
        if (
          payload !== undefined &&
          (!payload || typeof payload !== 'object' || Array.isArray(payload))
        )
          return ack(fail('Invalid command payload.'));
        try {
          const response = handler((payload ?? {}) as CommandPayload);
          if (!response.ok) telemetry?.totals.inc('commandsRejected');
          ack(response);
        } catch (error) {
          console.error(`Arena ${name}:`, error);
          ack(fail('Unable to complete that action.'));
        }
      });
    }
    function createRoom(payload: CommandPayload, practice = false) {
      if (playerFor(socket)) return fail('Leave the current room first.');
      if (!availableCharacter(payload.character)) return fail('Choose a valid character.');
      if (metrics().players >= MAX_PLAYERS) return fail('The server is full. Try again later.');
      let code;
      do {
        code = randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
      } while (rooms.has(code));
      if (!practice && payload.mode !== undefined && !validMode(payload.mode))
        return fail('Choose 1v1 or 2v2.');
      if (!practice && payload.visibility !== undefined && !validVisibility(payload.visibility))
        return fail('Choose a public or private room.');
      const modeId = payload.mode ?? clientCatalog.settings.defaultMode;
      const modeInfo = clientCatalog.modes.find((m) => m.id === modeId);
      const map = clientCatalog.maps.find(
        (m) => m.id === (payload.mapId ?? clientCatalog.settings.defaultMap),
      );
      if (!modeInfo || !map || !modeInfo.mapIds.includes(map.id))
        return fail('Choose an available map and game mode.');
      const settings = catalogService.settings(payload.settings, clientCatalog);
      if (!settings) return fail('Round length and win target must be whole numbers from 1 to 10.');
      const room: Room = {
        code,
        catalog: clientCatalog,
        map,
        mapId: map.id,
        modeInfo,
        testing: clientCatalog.testing,
        settings,
        mode: modeInfo.id,
        visibility: practice
          ? 'private'
          : validVisibility(payload.visibility)
            ? payload.visibility
            : 'private',
        hostId: null,
        id: randomUUID(),
        matchId: practice ? randomUUID() : null,
        practice,
        phase: practice ? 'playing' : 'lobby',
        players: [],
        createdAt: clock(),
      };
      if (practice) pickupSystem.reset(room);
      rooms.set(code, room);
      const player = createPlayer(
        payload.character,
        payload.nickname,
        practice ? 0 : null,
        room.map,
      );
      room.hostId = player.id;
      room.players.push(player);
      return adopt(socket, room, player);
    }
    command('game:catalog', (payload) =>
      payload.gameId !== undefined && payload.gameId !== clientCatalog.game.id
        ? fail('Unknown game.')
        : { ok: true, catalog: clientCatalog },
    );
    command('room:list', () => ({
      ok: true,
      rooms: [...rooms.values()]
        .filter(
          (r) =>
            canEnter(r) &&
            !r.practice &&
            r.visibility === 'public' &&
            r.phase === 'lobby' &&
            r.players.length < capacity(r),
        )
        .map((r) => ({
          code: r.code,
          mapId: r.mapId,
          mapName: r.map.name,
          characters: r.catalog.characters.map((c) => c.id),
          mode: r.mode,
          settings: r.settings,
          players: r.players.length,
          capacity: capacity(r),
          host: r.players.find((p) => p.id === r.hostId)?.nickname ?? 'Guest',
          taken: r.players.map((p) => p.character),
        })),
    }));
    command('room:info', (payload) => {
      const room =
        typeof payload.code === 'string' ? rooms.get(payload.code.trim().toUpperCase()) : undefined;
      if (!room || !canEnter(room) || room.phase !== 'lobby')
        return fail('Room not found or unavailable for this client.');
      return {
        ok: true,
        details: {
          code: room.code,
          mode: room.mode,
          mapId: room.mapId,
          settings: room.settings,
          characters: room.catalog.characters.map((c) => c.id),
          taken: room.players.map((p) => p.character),
        },
      };
    });
    command('room:create', (payload) => createRoom(payload));
    command('room:practice', (payload) => createRoom(payload, true));
    command('room:join', (payload) => {
      if (playerFor(socket)) return fail('Leave the current room first.');
      const room =
        typeof payload.code === 'string' ? rooms.get(payload.code.trim().toUpperCase()) : undefined;
      if (!room || !canEnter(room)) return fail('Room not found or unavailable for this client.');
      if (room.players.length >= capacity(room) || room.phase !== 'lobby')
        return fail('This room is full or already playing.');
      if (!availableCharacter(payload.character, room))
        return fail('Choose an available character.');
      if (room.players.some((p) => p.character === payload.character))
        return fail('That character is taken. Choose another.');
      if (metrics().players >= MAX_PLAYERS) return fail('The server is full. Try again later.');
      const player = createPlayer(payload.character, payload.nickname, null, room.map);
      room.players.push(player);
      return adopt(socket, room, player);
    });
    command('room:resume', (payload) => {
      const room = typeof payload.code === 'string' ? rooms.get(payload.code) : undefined;
      const player = room?.players.find(
        (p) => !p.bot && typeof payload.token === 'string' && p.token === payload.token,
      );
      if (
        !room ||
        !player ||
        !canEnter(room) ||
        (!player.connected && clock() - player.disconnectedAt > RECONNECT_MS)
      )
        return fail('The previous session has expired.');
      if (playerFor(socket) && playerFor(socket) !== player)
        return fail('Leave the current room first.');
      return adopt(socket, room, player);
    });
    command('room:select', (payload) => {
      const room = roomFor(socket),
        player = playerFor(socket);
      if (!room || !player || (room.phase !== 'lobby' && !room.practice))
        return fail('Character selection is only available in the lobby or practice.');
      if (
        !availableCharacter(payload.character, room) ||
        room.players.some((p) => p !== player && p.character === payload.character)
      )
        return fail('That character is unavailable.');
      if (room.practice) {
        pickupSystem.reset(room);
        room.projectiles = [];
        room.zones = [];
        room.reveals = [];
        room.effects = [];
        room.axeThrows = [];
        player.ultCharge = 0;
      }
      player.character = payload.character;
      resetReadiness(room);
      resetPlayer(player, player.team);
      broadcast(room);
      return { ok: true };
    });
    command('practice:refill', () => {
      const room = roomFor(socket),
        p = playerFor(socket);
      if (!room?.practice || !p) return fail('Only available in solo practice.');
      p.ultCharge = characterFor(p.character).ultimate.cost;
      p.skillReadyAt = 0;
      broadcast(room);
      return { ok: true };
    });
    command('room:bot:add', (payload) => {
      const room = roomFor(socket),
        host = playerFor(socket);
      if (!room || !host || room.phase !== 'lobby' || room.practice || room.hostId !== host.id)
        return fail('Only the lobby host can add bots.');
      if (payload.team !== 0 && payload.team !== 1) return fail('Choose a team for the bot.');
      if (
        room.players.length >= capacity(room) ||
        room.players.filter((p) => p.team === payload.team).length >= teamSize(room)
      )
        return fail('That team or room is full.');
      if (metrics().players >= MAX_PLAYERS) return fail('The server is full.');
      const available = room.catalog.characters.filter(
        (c) => !room.players.some((p) => p.character === c.id),
      );
      const character =
        payload.character === undefined
          ? available[0]
          : available.find((c) => c.id === payload.character);
      if (!character) return fail('Choose an available character for the bot.');
      const bot = createPlayer(character.id, `Bot ${character.name}`, payload.team, room.map);
      bot.bot = true;
      bot.connected = true;
      bot.token = '';
      bot.sessionId = '';
      room.players.push(bot);
      resetReadiness(room);
      event('bot-added', room, bot);
      broadcast(room);
      return { ok: true };
    });
    command('room:bot:remove', (payload) => {
      const room = roomFor(socket),
        host = playerFor(socket);
      if (!room || !host || room.phase !== 'lobby' || room.practice || room.hostId !== host.id)
        return fail('Only the lobby host can remove bots.');
      const bot = room.players.find((p) => p.bot && p.id === payload.playerId);
      if (!bot) return fail('Choose a bot in this room.');
      room.players = room.players.filter((p) => p !== bot);
      resetReadiness(room);
      event('bot-removed', room, bot);
      broadcast(room);
      return { ok: true };
    });
    command('room:team', (payload) => {
      const room = roomFor(socket),
        p = playerFor(socket);
      if (!room || !p || room.phase !== 'lobby') return fail('Change teams in the lobby.');
      if (payload.team !== null && payload.team !== 0 && payload.team !== 1)
        return fail('Choose a valid team.');
      if (payload.playerId !== undefined && typeof payload.playerId !== 'string')
        return fail('Choose a valid player.');
      const target =
        payload.playerId === undefined ? p : room.players.find((q) => q.id === payload.playerId);
      if (!target) return fail('That player is no longer in this room.');
      if (target !== p && room.hostId !== p.id)
        return fail('Only the host can move another player.');
      if (!target.connected) return fail('Wait for that player to reconnect.');
      if (
        payload.team !== null &&
        room.players.filter((q) => q !== target && q.team === payload.team).length >= teamSize(room)
      )
        return fail('That team is full. Free a slot first.');
      if (target.team === payload.team) return { ok: true };
      target.team = payload.team;
      resetCombatant(target);
      resetReadiness(room);
      broadcast(room);
      return { ok: true };
    });
    command('room:settings', (payload) => {
      const room = roomFor(socket),
        p = playerFor(socket);
      if (!room || !p || room.phase !== 'lobby' || room.hostId !== p.id)
        return fail('Only the lobby host can change room settings.');
      if (!validMode(payload.mode) || !validVisibility(payload.visibility))
        return fail('Invalid room settings.');
      const modeInfo = room.catalog.modes.find((m) => m.id === payload.mode),
        map = room.catalog.maps.find((m) => m.id === (payload.mapId ?? room.mapId));
      if (!modeInfo || !map || !modeInfo.mapIds.includes(map.id))
        return fail('Choose an available map and game mode.');
      const settings = catalogService.settings(payload.settings, room.catalog, room.settings);
      if (!settings) return fail('Round length and win target must be whole numbers from 1 to 10.');
      if (room.players.length > modeInfo.capacity) return fail('Too many players for 1v1.');
      const changed = room.mode !== payload.mode || room.mapId !== map.id;
      room.map = map;
      room.mapId = map.id;
      room.modeInfo = modeInfo;
      room.players.forEach((p) => {
        p.map = map;
      });
      room.mode = payload.mode;
      room.visibility = payload.visibility;
      room.settings = settings;
      if (changed)
        room.players.forEach((q) => {
          q.team = null;
          resetCombatant(q);
        });
      resetReadiness(room);
      broadcast(room);
      return { ok: true };
    });
    command('room:start', () => {
      const room = roomFor(socket),
        p = playerFor(socket);
      if (!room || !p || !['lobby', 'results'].includes(room.phase) || room.hostId !== p.id)
        return fail('Only the host can start from the lobby or results.');
      const problem = startProblem(room, { rematch: room.phase === 'results' });
      if (problem) return fail(problem);
      room.matchId = randomUUID();
      beginMatch(room, clock());
      event('match-start', room);
      broadcast(room);
      return { ok: true };
    });
    command('room:ready', () => {
      const room = roomFor(socket),
        player = playerFor(socket);
      if (!room || !player || room.phase !== 'lobby') return fail('You are not in a lobby.');
      if (player.team === null) return fail('Choose a team before readying up.');
      player.ready = !player.ready;
      broadcast(room);
      return { ok: true };
    });
    command('room:rematch', () => {
      const room = roomFor(socket),
        player = playerFor(socket);
      if (!room || !player || room.phase !== 'results')
        return fail('Rematches are available after a match.');
      const problem = startProblem({
        ...room,
        players: room.players.map((p) => ({ ...p, ready: true })),
      });
      if (problem) return fail(problem);
      room.rematchVotes ??= [];
      if (!room.rematchVotes.includes(player.id)) room.rematchVotes.push(player.id);
      broadcast(room);
      return { ok: true };
    });
    command('room:return', () => {
      const room = roomFor(socket);
      if (!room || !playerFor(socket) || room.phase !== 'results')
        return fail('Return after the match has finished.');
      if (room.hostId !== socket.data.playerId)
        return fail('Only the host can return everyone to the lobby.');
      room.phase = 'lobby';
      room.rematchVotes = [];
      room.projectiles = [];
      room.zones = [];
      room.reveals = [];
      room.effects = [];
      room.axeThrows = [];
      room.players.forEach((p) => {
        p.ready = Boolean(p.bot);
        resetCombatant(p);
      });
      broadcast(room);
      return { ok: true };
    });
    command('room:leave', () => {
      leave(socket);
      return { ok: true };
    });
    command('telemetry:ping', () => ({ ok: true }));
    socket.on('telemetry:summary', (payload, ack) => {
      const p = playerFor(socket),
        r = roomFor(socket),
        now = clock();
      if (now - telemetryWindow >= 1000) {
        telemetryCount = 0;
        telemetryWindow = now;
      }
      if (++telemetryCount > 4 || !p || !r || now - telemetryAt < 200) {
        telemetry?.totals.inc('telemetryRejected');
        return typeof ack === 'function' ? ack({ ok: false }) : undefined;
      }
      const data = validClientSummary(payload);
      if (!data) {
        telemetry?.totals.inc('telemetryRejected');
        return typeof ack === 'function' ? ack({ ok: false }) : undefined;
      }
      telemetryAt = now;
      telemetry?.record('client-window', data, r, p);
      if (typeof ack === 'function') ack({ ok: true });
    });
    socket.on('player:input', (payload) => {
      if (!allowed('input')) {
        telemetry?.totals.inc('inputRateLimited');
        return;
      }
      const player = playerFor(socket),
        input = parseInput(payload);
      if (
        roomFor(socket)?.phase !== 'playing' ||
        !player ||
        !input ||
        input.seq <= player.lastSeq ||
        input.seq > player.lastSeq + 10_000
      ) {
        telemetry?.totals.inc('inputsRejected');
        return;
      }
      const stats = telemetry?.peer(player, roomFor(socket));
      stats?.inc('inputCount');
      stats?.inc('inputBytes', Buffer.byteLength(JSON.stringify(payload)));
      if (player.lastSeq > 0 && input.seq > player.lastSeq + 1)
        stats?.inc('inputSequenceGaps', input.seq - player.lastSeq - 1);
      player.telemetryStale = false;
      player.lastSeq = input.seq;
      player.input = input;
      player.inputAt = clock();
    });
    socket.on('disconnect', () => leave(socket, true));
  });
  const bots = new BotManager();
  function step(now = clock()) {
    bots.synchronize(rooms.values());
    const started = performance.now();
    telemetry?.totals.add('tickIntervalMs', started - tickAt);
    tickAt = started;
    for (const room of rooms.values()) {
      for (const p of room.players) {
        if (!p.connected && now - p.disconnectedAt > RECONNECT_MS) {
          if (activeMatch(room))
            finishMatch(
              room,
              room.players.find((item) => item.team !== p.team && item.connected)?.team ?? null,
              'forfeit',
            );
          event('reservation-expired', room, p);
          telemetry?.retire(room, p);
          room.players = room.players.filter((item) => item !== p);
          resetReadiness(room);
          transferHost(room);
          broadcast(room);
        }
      }
      if (!room.players.some((p) => !p.bot)) {
        rooms.delete(room.code);
        continue;
      }
      const previousPhase = room.phase;
      if (!room.practice) updateRounds(room, now);
      bots.update(room, now);
      for (const p of room.players) {
        const input = p.connected && (p.bot || now - p.inputAt < 250) ? p.input : neutralInput();
        if (room.phase === 'playing' && p.connected && !p.bot) {
          const stats = telemetry?.peer(p, room);
          if (p.inputAt) stats?.add('inputAgeMs', Math.max(0, now - p.inputAt));
          if (p.inputAt && now - p.inputAt >= 250 && !p.telemetryStale) {
            stats?.inc('staleInputTimeouts');
            p.telemetryStale = true;
          }
        }
        p.activeInput = input;
        if (room.phase === 'playing') movePlayer(p, input, DT, now);
        else {
          p.vx = 0;
          p.vz = 0;
        }
        p.ack = p.lastSeq;
      }
      if (room.phase === 'playing') {
        separatePlayers(room.players);
        const saved = room.players.map((p) => p.input);
        room.players.forEach((p) => {
          p.input = p.activeInput;
        });
        stepCombat(room, DT, now);
        room.players.forEach((p, i) => {
          p.input = saved[i];
        });
        if (!room.practice) updateRounds(room, now);
      }
      transition(room);
      if (room.phase !== previousPhase) broadcast(room);
    }
    const duration = performance.now() - started;
    telemetry?.totals.add('tickDurationMs', duration);
    if (duration > DT * 1000) telemetry?.totals.inc('tickOverruns');
  }
  function sendSnapshots() {
    const now = clock();
    for (const room of rooms.values()) room.snapshotSeq = (room.snapshotSeq ?? 0) + 1;
    for (const room of rooms.values())
      for (const viewer of room.players) {
        if (!viewer.connected || viewer.bot) continue;
        // Projectiles/zones/reveal rings are public world effects, not hidden actor tracking.
        const snapshot = {
          ...state(room, viewer, false),
          now,
          projectiles: room.projectiles ?? [],
          zones: room.zones ?? [],
          reveals: room.reveals ?? [],
          effects: room.effects ?? [],
          axeThrows: (room.axeThrows ?? []).map(({ hitIds, ...axe }) => axe),
        };
        telemetry?.peer(viewer, room).inc('snapshotCount');
        telemetry
          ?.peer(viewer, room)
          .inc('snapshotBytes', Buffer.byteLength(JSON.stringify(snapshot)));
        io.sockets.sockets.get(viewer.socketId)?.volatile.emit('world:snapshot', snapshot);
      }
  }
  const tickTimer = options.manual ? null : setInterval(() => step(), DT * 1000);
  const snapshotTimer = options.manual ? null : setInterval(sendSnapshots, 50);
  const telemetryTimer = telemetry ? setInterval(() => telemetry.flush(rooms), 5000) : null;
  telemetryTimer?.unref();
  event('server-start');
  return {
    io,
    rooms,
    telemetry,
    step,
    sendSnapshots,
    metrics,
    close: async () => {
      if (tickTimer) clearInterval(tickTimer);
      if (snapshotTimer) clearInterval(snapshotTimer);
      if (telemetryTimer) clearInterval(telemetryTimer);
      await new Promise((resolve) => io.close(resolve));
      await telemetry?.close(rooms);
    },
  };
}
