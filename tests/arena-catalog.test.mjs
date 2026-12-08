import { GameCatalogService } from '../src/games/karczmageddon/server/catalog/GameCatalog.ts';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { io } from 'socket.io-client';
import { attachArenaServer } from '../src/games/karczmageddon/server/arena-server.ts';
import { SOCKET_PATH } from '../src/games/karczmageddon/shared/network/protocol.mjs';
import { DEFAULT_MAP, MAPS } from '../src/games/karczmageddon/shared/world/map.mjs';
import { createLocalMovement } from '../src/games/karczmageddon/client/network/local-movement.mjs';
import { neutralInput } from '../src/games/karczmageddon/shared/index.ts';
const command = (s, event, payload = {}) => s.timeout(2000).emitWithAck(event, payload);
async function fixture(t, catalog = {}) {
  let now = 1000;
  const http = createServer(),
    arena = attachArenaServer(http, { manual: true, now: () => now, catalog });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const clients = [];
  t.after(async () => {
    clients.forEach((s) => s.disconnect());
    await arena.close();
  });
  return {
    arena,
    advance: () => {
      now += 1000 / 30;
      arena.step(now);
    },
    now: () => now,
    client: async (auth = {}) => {
      const s = io(`http://127.0.0.1:${http.address().port}`, {
        path: SOCKET_PATH,
        transports: ['websocket'],
        reconnection: false,
        auth,
      });
      clients.push(s);
      await once(s, 'connect');
      return s;
    },
  };
}
test('server catalog filters disabled/testing content per client and cannot be expanded by forged flags or capabilities', async (t) => {
  const f = await fixture(t, {
    disabledCharacters: ['janosik'],
    testCharacters: ['krecik'],
    testToken: 'fixture-token',
    disabledModes: ['2v2'],
  });
  const publicClient = await f.client({
      testing: true,
      testToken: 'wrong',
      supportedCharacters: ['fox', 'krecik', 'janosik', 'gypsy-king', 'invented'],
    }),
    tester = await f.client({ testToken: 'fixture-token' });
  const publicView = (
      await command(publicClient, 'game:catalog', { gameId: 'karczmageddon', testing: true })
    ).catalog,
    testView = (await command(tester, 'game:catalog')).catalog;
  assert.deepEqual(
    publicView.characters.map((c) => c.id),
    ['fox', 'gypsy-king'],
  );
  assert.equal(publicView.testing, false);
  assert.deepEqual(
    testView.characters.map((c) => c.id),
    ['fox', 'krecik', 'gypsy-king'],
  );
  assert.equal(testView.testing, true);
  assert.deepEqual(
    publicView.modes.map((m) => m.id),
    ['1v1'],
  );
  assert.equal(publicView.maps[0].arena.width, 40);
  assert.ok(publicView.characters[0].stats.attack.length);
  assert.equal(JSON.stringify(testView).includes('fixture-token'), false);
  assert.equal(JSON.stringify(publicView).includes('janosik'), false);
  assert.equal((await command(publicClient, 'game:catalog', { gameId: 'other-game' })).ok, false);
  assert.equal((await command(publicClient, 'room:create', { character: 'krecik' })).ok, false);
  assert.equal((await command(tester, 'room:create', { character: 'janosik' })).ok, false);
  const narrow = await f.client({ supportedCharacters: ['fox'] });
  assert.deepEqual(
    (await command(narrow, 'game:catalog')).catalog.characters.map((c) => c.id),
    ['fox'],
  );
});
test('room creation/settings enforce the advertised modes, maps, character roster and server setting choices', async (t) => {
  const f = await fixture(t, {
      disabledCharacters: ['janosik'],
      disabledModes: ['2v2'],
      roundMinutes: [2, 4],
      wins: [1, 2],
      defaults: { roundMinutes: 2, wins: 1 },
    }),
    a = await f.client();
  for (const payload of [
    { character: 'janosik' },
    { character: 'fox', mode: '2v2' },
    { character: 'fox', mapId: 'forged-map' },
    { character: 'fox', settings: { roundMinutes: 5 } },
    { character: 'fox', settings: { wins: null } },
  ])
    assert.equal((await command(a, 'room:create', payload)).ok, false);
  const made = await command(a, 'room:create', { character: 'fox', visibility: 'public' });
  assert.equal(made.ok, true);
  assert.deepEqual(made.room.settings, { roundMinutes: 2, wins: 1 });
  assert.equal(made.room.mapId, DEFAULT_MAP.id);
  assert.equal(made.room.modeInfo.teamSize, 1);
  assert.deepEqual(made.room.catalog.settings.roundMinutes, [2, 4]);
  assert.equal((await command(a, 'room:select', { character: 'janosik' })).ok, false);
  for (const patch of [
    { mode: '2v2' },
    { mode: '1v1', mapId: 'forged-map' },
    { mode: '1v1', settings: { roundMinutes: 3 } },
  ])
    assert.equal((await command(a, 'room:settings', { visibility: 'public', ...patch })).ok, false);
  assert.equal(
    (
      await command(a, 'room:settings', {
        mode: '1v1',
        visibility: 'public',
        settings: { roundMinutes: 4, wins: 2 },
      })
    ).ok,
    true,
  );
  const b = await f.client({ supportedCharacters: ['fox'] });
  assert.equal(
    (await command(b, 'room:join', { code: made.room.code, character: 'fox' })).ok,
    false,
  );
  assert.equal((await command(b, 'room:info', { code: made.room.code })).ok, false);
});
test('testing rooms are isolated from public discovery, invites and resume; public rooms cannot gain testing picks', async (t) => {
  const f = await fixture(t, { testCharacters: ['krecik'], testToken: 'fixture-token' }),
    a = await f.client({ testToken: 'fixture-token' }),
    b = await f.client(),
    c = await f.client({ testToken: 'fixture-token' });
  const made = await command(a, 'room:create', { character: 'krecik', visibility: 'public' });
  assert.equal(made.ok, true);
  assert.equal((await command(b, 'room:list')).rooms.length, 0);
  assert.equal((await command(c, 'room:list')).rooms.length, 1);
  assert.equal(
    (await command(b, 'room:join', { code: made.room.code, character: 'fox' })).ok,
    false,
  );
  assert.equal((await command(b, 'room:info', { code: made.room.code })).ok, false);
  assert.equal(
    (await command(b, 'room:resume', { code: made.room.code, token: made.token })).ok,
    false,
  );
  assert.equal(
    (await command(c, 'room:join', { code: made.room.code, character: 'fox' })).ok,
    true,
  );
  const publicRoom = await command(b, 'room:create', { character: 'fox' });
  assert.equal(publicRoom.ok, true);
  await command(c, 'room:leave');
  assert.equal(
    (await command(c, 'room:info', { code: publicRoom.room.code })).details.characters.includes(
      'krecik',
    ),
    false,
  );
  assert.equal(
    (await command(c, 'room:join', { code: publicRoom.room.code, character: 'krecik' })).ok,
    false,
  );
  assert.equal(
    (await command(c, 'room:join', { code: publicRoom.room.code, character: 'janosik' })).ok,
    true,
  );
  assert.equal((await command(c, 'room:select', { character: 'krecik' })).ok, false);
});
test('per-room server maps reach bootstrap, collision and client prediction without leaking into every snapshot', async (t) => {
  const tiny = {
    ...structuredClone(DEFAULT_MAP),
    id: 'fixture-tiny',
    name: 'Fixture arena',
    arena: { width: 12, depth: 12, playerRadius: 0.46 },
    spawns: [
      { x: 0, z: 4, aimX: 1, aimZ: 0 },
      { x: 0, z: -4, aimX: 1, aimZ: 0 },
    ],
    cover: [],
    bushes: [],
  };
  MAPS[tiny.id] = tiny;
  t.after(() => {
    delete MAPS[tiny.id];
  });
  const f = await fixture(t),
    a = await f.client();
  const made = await command(a, 'room:practice', { character: 'fox', mapId: tiny.id });
  assert.equal(made.ok, true);
  assert.equal(made.room.map.arena.width, 12);
  assert.equal(made.room.players[0].z, 4);
  const room = f.arena.rooms.get(made.room.code),
    actor = room.players[0];
  assert.equal(actor.map.id, tiny.id);
  const b = await f.client(),
    base = await command(b, 'room:practice', { character: 'fox' }),
    other = f.arena.rooms.get(base.room.code).players[0];
  for (let tick = 0; tick < 60; tick++) {
    for (const socket of [a, b]) {
      const received = once(f.arena.io.sockets.sockets.get(socket.id), 'player:input');
      socket.emit('player:input', { ...neutralInput(), seq: tick + 1, moveX: 1 });
      await received;
    }
    f.advance();
  }
  assert.ok(Math.abs(actor.x - 5.54) < 1e-8);
  assert.ok(Math.abs(other.x - 9.6) < 1e-8);
  assert.equal(other.map.id, DEFAULT_MAP.id);
  const local = createLocalMovement();
  local.reset({ ...made.room.players[0], x: 5.5, map: made.room.map }, 0);
  assert.ok(Math.abs(local.frame({ ...neutralInput(), moveX: 1 }, 100).x - 5.54) < 1e-8);
  const snapshot = once(a, 'world:snapshot');
  f.arena.sendSnapshots();
  const [data] = await snapshot;
  assert.equal(data.mapId, tiny.id);
  assert.equal(data.map, undefined);
  assert.equal(data.catalog, undefined);
});

test('tester-only map and mode flags reject direct public requests', async (t) => {
  const f = await fixture(t, {
      testMaps: [DEFAULT_MAP.id],
      testModes: ['2v2'],
      testToken: 'fixture-token',
    }),
    a = await f.client(),
    b = await f.client({ testToken: 'fixture-token' });
  const publicView = (await command(a, 'game:catalog')).catalog;
  assert.equal(publicView.maps.length, 0);
  assert.equal(publicView.modes.length, 0);
  assert.equal(
    (await command(a, 'room:create', { character: 'fox', mode: '2v2', mapId: DEFAULT_MAP.id })).ok,
    false,
  );
  const testerView = (await command(b, 'game:catalog')).catalog;
  assert.equal(testerView.maps.length, 1);
  assert.equal(testerView.modes.length, 2);
  assert.equal(
    (await command(b, 'room:create', { character: 'fox', mode: '2v2', mapId: DEFAULT_MAP.id })).ok,
    true,
  );
});

test('server defaults follow enabled content and invalid policy IDs fail before accepting clients', () => {
  const service = new GameCatalogService({
    defaultMode: '2v2',
    defaultMap: DEFAULT_MAP.id,
    testModes: ['2v2'],
    testToken: 'fixture-token',
  });
  assert.equal(service.view().settings.defaultMode, '1v1');
  assert.equal(service.view({ testToken: 'fixture-token' }).settings.defaultMode, '2v2');
  assert.throws(() => new GameCatalogService({ disabledCharacters: ['typo'] }));
  assert.throws(() => new GameCatalogService({ defaultMap: 'typo' }));
  assert.throws(() => new GameCatalogService({ roundMinutes: [2], defaults: { roundMinutes: 5 } }));
});
