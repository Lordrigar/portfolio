import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { io } from 'socket.io-client';
import { attachArenaServer } from '../src/games/karczmageddon/server/arena-server.ts';
import { SOCKET_PATH } from '../src/games/karczmageddon/shared/network/protocol.mjs';
async function fixture(t) {
  let now = 1000;
  const http = createServer(),
    arena = attachArenaServer(http, { manual: true, now: () => now });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const sockets = [];
  t.after(async () => {
    sockets.forEach((s) => s.disconnect());
    await arena.close();
  });
  return {
    arena,
    get now() {
      return now;
    },
    advance(ms = 1001) {
      now += ms;
      arena.step(now);
    },
    async client() {
      const s = io(`http://127.0.0.1:${http.address().port}`, {
        path: SOCKET_PATH,
        transports: ['websocket'],
        reconnection: false,
        forceNew: true,
      });
      await once(s, 'connect');
      sockets.push(s);
      return s;
    },
  };
}
const cmd = (s, name, p = {}) => s.timeout(2000).emitWithAck(name, p);
async function chooseTeams(a, b) {
  assert.equal((await cmd(a, 'room:team', { team: 0 })).ok, true);
  assert.equal((await cmd(b, 'room:team', { team: 1 })).ok, true);
}

test('public discovery excludes private, practice, full and active rooms and never sends tokens', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client(),
    c = await f.client(),
    d = await f.client();
  const created = await cmd(a, 'room:create', {
    character: 'fox',
    mode: '1v1',
    visibility: 'public',
  });
  await cmd(b, 'room:create', { character: 'krecik', visibility: 'private' });
  await cmd(c, 'room:practice', { character: 'janosik' });
  const listed = await cmd(d, 'room:list');
  assert.deepEqual(
    listed.rooms.map((r) => r.code),
    [created.room.code],
  );
  assert.ok(!JSON.stringify(listed).includes(created.token));
  assert.deepEqual(listed.rooms[0].taken, ['fox']);
  await cmd(d, 'room:join', { code: created.room.code, character: 'janosik' });
  assert.equal((await cmd(c, 'room:list')).rooms.length, 0);
  await cmd(d, 'room:leave');
  assert.equal((await cmd(c, 'room:list')).rooms.length, 1);
  assert.equal((await cmd(d, 'room:create', { mode: '3v3', character: 'fox' })).ok, false);
});
test('only host can start, readiness never auto-starts, changes invalidate ready and duplicate starts fail', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const c = await cmd(a, 'room:create', { character: 'fox' });
  await cmd(b, 'room:join', { code: c.room.code, character: 'krecik' });
  const room = f.arena.rooms.get(c.room.code);
  assert.equal((await cmd(a, 'room:start')).ok, false);
  await chooseTeams(a, b);
  await cmd(a, 'room:ready');
  await cmd(b, 'room:ready');
  assert.equal(room.phase, 'lobby');
  assert.equal((await cmd(b, 'room:start')).ok, false);
  assert.equal((await cmd(b, 'room:settings', { mode: '2v2', visibility: 'public' })).ok, false);
  await cmd(b, 'room:select', { character: 'janosik' });
  assert.ok(room.players.every((p) => !p.ready));
  await chooseTeams(a, b);
  await cmd(a, 'room:ready');
  await cmd(b, 'room:ready');
  assert.equal((await cmd(a, 'room:start')).ok, true);
  assert.equal((await cmd(a, 'room:start')).ok, false);
  assert.equal(room.phase, 'countdown');
  assert.equal((await cmd(b, 'room:team', { team: null })).ok, false);
});
test('2v2 enforces four exclusive picks, team capacity, slot swaps, separate spawns and team elimination', async (t) => {
  const f = await fixture(t),
    clients = await Promise.all(Array.from({ length: 5 }, () => f.client()));
  const c = await cmd(clients[0], 'room:create', {
    character: 'fox',
    mode: '2v2',
    visibility: 'public',
  });
  const room = f.arena.rooms.get(c.room.code);
  for (const [i, character] of ['krecik', 'janosik', 'gypsy-king'].entries())
    assert.equal(
      (await cmd(clients[i + 1], 'room:join', { code: c.room.code, character })).ok,
      true,
    );
  assert.equal(
    (await cmd(clients[4], 'room:join', { code: c.room.code, character: 'fox' })).ok,
    false,
  );
  assert.deepEqual(
    room.players.map((p) => p.team),
    [null, null, null, null],
  );
  for (const [index, client] of clients.slice(0, 4).entries())
    assert.equal((await cmd(client, 'room:team', { team: index % 2 })).ok, true);
  assert.equal(
    (await cmd(clients[0], 'room:settings', { mode: '1v1', visibility: 'public' })).ok,
    false,
  );
  assert.equal((await cmd(clients[0], 'room:team', { team: 1 })).ok, false);
  await cmd(clients[0], 'room:team', { team: null });
  assert.equal((await cmd(clients[0], 'room:start')).ok, false);
  await cmd(clients[1], 'room:team', { team: 0 });
  await cmd(clients[0], 'room:team', { team: 1 });
  for (const s of clients.slice(0, 4)) await cmd(s, 'room:ready');
  assert.equal(room.phase, 'lobby');
  f.advance();
  assert.equal((await cmd(clients[0], 'room:start')).ok, true);
  assert.equal(new Set(room.players.map((p) => `${p.x},${p.z}`)).size, 4);
  f.advance(3001);
  assert.equal(room.phase, 'playing');
  const blue = room.players.filter((p) => p.team === 0),
    amber = room.players.filter((p) => p.team === 1);
  blue[0].alive = false;
  f.advance(33);
  assert.equal(room.phase, 'playing');
  blue[1].alive = false;
  f.advance(33);
  assert.equal(room.roundWinner, 1);
  assert.equal(room.scores[1], 1);
  f.advance(3001);
  f.advance(3001);
  room.players.forEach((p) => {
    p.alive = false;
  });
  f.advance(33);
  assert.equal(room.roundWinner, null);
  assert.deepEqual(room.scores, [0, 1]);
});
test('host disconnect transfers authority, cancels countdown, reserves identity and resume does not reclaim host', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const c = await cmd(a, 'room:create', { character: 'fox' });
  const joined = await cmd(b, 'room:join', { code: c.room.code, character: 'krecik' });
  const room = f.arena.rooms.get(c.room.code);
  await chooseTeams(a, b);
  await cmd(a, 'room:ready');
  await cmd(b, 'room:ready');
  await cmd(a, 'room:start');
  const gone = once(f.arena.io.sockets.sockets.get(a.id), 'disconnect');
  a.disconnect();
  await gone;
  assert.equal(room.phase, 'lobby');
  assert.equal(room.hostId, joined.playerId);
  assert.ok(room.players.every((p) => !p.ready));
  assert.equal((await cmd(b, 'room:start')).ok, false);
  const r = await f.client();
  const resumed = await cmd(r, 'room:resume', { code: c.room.code, token: c.token });
  assert.equal(resumed.playerId, c.playerId);
  assert.equal(resumed.room.hostId, joined.playerId);
  assert.equal((await cmd(r, 'room:start')).ok, false);
  await chooseTeams(r, b);
  await cmd(r, 'room:ready');
  await cmd(b, 'room:ready');
  assert.equal((await cmd(b, 'room:start')).ok, true);
  f.advance(3001);
  await cmd(r, 'room:leave');
  assert.equal(room.phase, 'results');
  assert.equal(room.winner, 1);
});
test('concurrent exclusive picks cannot collide and membership changes reset readiness', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const c = await cmd(a, 'room:create', { character: 'fox' });
  await cmd(a, 'room:team', { team: 0 });
  await cmd(a, 'room:ready');
  await cmd(b, 'room:join', { code: c.room.code, character: 'krecik' });
  const room = f.arena.rooms.get(c.room.code);
  assert.equal(room.players[0].ready, false);
  const results = await Promise.all([
    cmd(a, 'room:select', { character: 'janosik' }),
    cmd(b, 'room:select', { character: 'janosik' }),
  ]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.equal(new Set(room.players.map((p) => p.character)).size, 2);
});
test('room rules default to five minutes, validate host changes and govern timers, wins and rematches', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  for (const settings of [
    { roundMinutes: 0 },
    { roundMinutes: 11 },
    { roundMinutes: 1.5 },
    { roundMinutes: '5' },
    { wins: 0 },
    { wins: 11 },
    { wins: '2' },
  ])
    assert.equal((await cmd(a, 'room:create', { character: 'fox', settings })).ok, false);
  f.advance();
  const created = await cmd(a, 'room:create', { character: 'fox', visibility: 'public' });
  assert.deepEqual(created.room.settings, { roundMinutes: 5, wins: 3 });
  const room = f.arena.rooms.get(created.room.code);
  await cmd(b, 'room:join', { code: room.code, character: 'krecik' });
  await chooseTeams(a, b);
  await cmd(a, 'room:ready');
  await cmd(b, 'room:ready');
  const settings = { roundMinutes: 2, wins: 1 };
  assert.equal(
    (await cmd(b, 'room:settings', { mode: '1v1', visibility: 'public', settings })).ok,
    false,
  );
  assert.equal(
    (await cmd(a, 'room:settings', { mode: '1v1', visibility: 'public', settings: { wins: -1 } }))
      .ok,
    false,
  );
  assert.ok(room.players.every((p) => p.ready));
  assert.equal(
    (await cmd(a, 'room:settings', { mode: '1v1', visibility: 'public', settings })).ok,
    true,
  );
  assert.deepEqual(room.settings, settings);
  assert.ok(room.players.every((p) => !p.ready));
  // Changing unrelated settings keeps the chosen rules.
  assert.equal((await cmd(a, 'room:settings', { mode: '1v1', visibility: 'private' })).ok, true);
  assert.deepEqual(room.settings, settings);
  f.advance();
  await chooseTeams(a, b);
  await cmd(a, 'room:ready');
  await cmd(b, 'room:ready');
  await cmd(a, 'room:start');
  assert.equal(
    (await cmd(a, 'room:settings', { mode: '1v1', visibility: 'private', settings: { wins: 5 } }))
      .ok,
    false,
  );
  f.advance(3000);
  assert.equal(room.phase, 'playing');
  assert.equal(room.roundEndsAt - f.now, 120000);
  f.advance(119999);
  assert.equal(room.phase, 'playing');
  f.advance(1);
  assert.equal(room.reason, 'round-timeout');
  assert.deepEqual(room.scores, [0, 0]);
  f.advance(3000);
  f.advance(3000);
  room.players[1].alive = false;
  f.advance(1);
  assert.equal(room.phase, 'results');
  assert.equal(room.winner, 0);
  assert.equal(room.reason, 'win-target');
  f.advance();
  await cmd(a, 'room:rematch');
  await cmd(b, 'room:rematch');
  assert.equal((await cmd(a, 'room:start')).ok, true);
  assert.deepEqual(room.settings, settings);
  assert.deepEqual(room.scores, [0, 0]);
  f.advance(3000);
  assert.equal(room.phase, 'playing');
  assert.equal(room.roundEndsAt - f.now, 120000);
  assert.equal(room.matchEndsAt - (f.now - 3000), 252000);
});
test('custom creation rules appear in discovery and joined room state', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client(),
    settings = { roundMinutes: 10, wins: 10 };
  const created = await cmd(a, 'room:create', { character: 'fox', visibility: 'public', settings });
  assert.deepEqual(created.room.settings, settings);
  assert.deepEqual((await cmd(b, 'room:list')).rooms[0].settings, settings);
  assert.deepEqual(
    (await cmd(b, 'room:join', { code: created.room.code, character: 'krecik' })).room.settings,
    settings,
  );
});

test('TypeScript server still validates unknown command shapes and nested settings at runtime', async (t) => {
  const f = await fixture(t),
    a = await f.client();
  for (const payload of [false, 42, 'room', []])
    assert.equal((await cmd(a, 'room:create', payload)).ok, false);
  for (const settings of [null, [], false, '5'])
    assert.equal((await cmd(a, 'room:create', { character: 'fox', settings })).ok, false);
  const created = await cmd(a, 'room:create', {
    character: 'fox',
    settings: { roundMinutes: 2, wins: 4 },
  });
  assert.equal(created.ok, true);
  assert.deepEqual(created.room.settings, { roundMinutes: 2, wins: 4 });
  const room = f.arena.rooms.get(created.room.code);
  assert.equal(
    (await cmd(a, 'room:settings', { mode: '1v1', visibility: 'public', settings: { wins: '3' } }))
      .ok,
    false,
  );
  assert.deepEqual(room.settings, { roundMinutes: 2, wins: 4 });
});

test('new arrivals wait unassigned, cannot ready, and only the host can move other room members', async (t) => {
  const f = await fixture(t),
    host = await f.client(),
    guest = await f.client(),
    outsider = await f.client();
  const created = await cmd(host, 'room:create', { character: 'fox' }),
    joined = await cmd(guest, 'room:join', { code: created.room.code, character: 'krecik' });
  const other = await cmd(outsider, 'room:create', { character: 'janosik' }),
    room = f.arena.rooms.get(created.room.code);
  assert.equal(created.room.players[0].team, null);
  assert.ok(joined.room.players.every((p) => p.team === null));
  assert.equal((await cmd(host, 'room:ready')).ok, false);
  assert.equal((await cmd(guest, 'room:ready')).ok, false);
  assert.equal((await cmd(host, 'room:start')).ok, false);
  assert.equal((await cmd(guest, 'room:team', { playerId: created.playerId, team: 0 })).ok, false);
  assert.equal((await cmd(host, 'room:team', { playerId: other.playerId, team: 0 })).ok, false);
  assert.equal((await cmd(host, 'room:team', { playerId: 12, team: 0 })).ok, false);
  assert.equal((await cmd(host, 'room:team', { playerId: joined.playerId, team: 8 })).ok, false);
  assert.ok(room.players.every((p) => p.team === null));
  assert.equal((await cmd(host, 'room:team', { playerId: joined.playerId, team: 1 })).ok, true);
  assert.equal(room.players[1].team, 1);
  assert.equal((await cmd(host, 'room:team', { team: 0 })).ok, true);
  await cmd(host, 'room:ready');
  await cmd(guest, 'room:ready');
  assert.ok(room.players.every((p) => p.ready));
  f.advance();
  // Repeating placement in the same team should not clear readiness.
  assert.equal((await cmd(host, 'room:team', { playerId: joined.playerId, team: 1 })).ok, true);
  assert.ok(room.players.every((p) => p.ready));
  assert.equal((await cmd(host, 'room:team', { playerId: joined.playerId, team: null })).ok, true);
  assert.ok(room.players.every((p) => !p.ready));
  assert.equal((await cmd(host, 'room:start')).ok, false);
  assert.equal((await cmd(guest, 'room:ready')).ok, false);
  assert.equal((await cmd(guest, 'room:team', { team: 1 })).ok, true);
  await cmd(host, 'room:ready');
  await cmd(guest, 'room:ready');
  assert.equal((await cmd(host, 'room:start')).ok, true);
  assert.equal((await cmd(host, 'room:team', { playerId: joined.playerId, team: null })).ok, false);
});
test('concurrent self/host placements cannot overfill a team and mode changes return everyone to the lobby', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const c = await cmd(a, 'room:create', { character: 'fox' }),
    j = await cmd(b, 'room:join', { code: c.room.code, character: 'krecik' });
  const room = f.arena.rooms.get(c.room.code);
  const attempts = await Promise.all([
    cmd(a, 'room:team', { playerId: j.playerId, team: 0 }),
    cmd(a, 'room:team', { team: 0 }),
  ]);
  assert.equal(attempts.filter((r) => r.ok).length, 1);
  assert.equal(room.players.filter((p) => p.team === 0).length, 1);
  assert.equal((await cmd(a, 'room:settings', { mode: '2v2', visibility: 'public' })).ok, true);
  assert.ok(room.players.every((p) => p.team === null));
  assert.equal((await cmd(b, 'room:team', { team: 1 })).ok, true);
  assert.equal((await cmd(a, 'room:team', { team: 1 })).ok, true);
  assert.equal((await cmd(a, 'room:settings', { mode: '1v1', visibility: 'public' })).ok, true);
  assert.ok(room.players.every((p) => p.team === null));
});
test('host transfer changes assignment authority; disconnected reservations keep teams until resume', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const c = await cmd(a, 'room:create', { character: 'fox' }),
    j = await cmd(b, 'room:join', { code: c.room.code, character: 'krecik' });
  await chooseTeams(a, b);
  const room = f.arena.rooms.get(c.room.code);
  const gone = once(f.arena.io.sockets.sockets.get(a.id), 'disconnect');
  a.disconnect();
  await gone;
  assert.equal(room.hostId, j.playerId);
  assert.deepEqual(
    room.players.map((p) => p.team),
    [0, 1],
  );
  assert.equal((await cmd(b, 'room:team', { playerId: c.playerId, team: null })).ok, false);
  const resumed = await f.client();
  await cmd(resumed, 'room:resume', { code: c.room.code, token: c.token });
  assert.equal((await cmd(resumed, 'room:team', { playerId: j.playerId, team: null })).ok, false);
  assert.equal((await cmd(b, 'room:team', { playerId: c.playerId, team: null })).ok, true);
  assert.equal(room.players[0].team, null);
  assert.equal((await cmd(resumed, 'room:team', { team: 0 })).ok, true);
});

test('host starts 2v1 with everyone ready, elimination respects whole teams and all three must vote for rematch', async (t) => {
  const f = await fixture(t),
    clients = await Promise.all(Array.from({ length: 4 }, () => f.client()));
  const created = await cmd(clients[0], 'room:create', {
    character: 'fox',
    mode: '2v2',
    settings: { wins: 1 },
  });
  for (const [index, character] of ['krecik', 'janosik'].entries())
    await cmd(clients[index + 1], 'room:join', { code: created.room.code, character });
  const room = f.arena.rooms.get(created.room.code);
  for (const [index, client] of clients.slice(0, 3).entries())
    assert.equal((await cmd(client, 'room:team', { team: index % 2 })).ok, true);
  await cmd(clients[0], 'room:ready');
  await cmd(clients[1], 'room:ready');
  assert.equal((await cmd(clients[0], 'room:start')).ok, false);
  await cmd(clients[2], 'room:ready');
  assert.equal((await cmd(clients[1], 'room:start')).ok, false);
  assert.equal((await cmd(clients[0], 'room:start')).ok, true);
  assert.equal(room.phase, 'countdown');
  assert.deepEqual(
    room.players.map((p) => p.team),
    [0, 1, 0],
  );
  assert.equal(new Set(room.players.map((p) => `${p.x},${p.z}`)).size, 3);
  assert.equal(
    (await cmd(clients[3], 'room:join', { code: room.code, character: 'gypsy-king' })).ok,
    false,
  );
  f.advance(3001);
  room.players[0].alive = false;
  f.advance(33);
  assert.equal(room.phase, 'playing');
  room.players[2].alive = false;
  f.advance(33);
  assert.equal(room.phase, 'results');
  assert.equal(room.winner, 1);
  f.advance();
  for (const client of clients.slice(0, 2))
    assert.equal((await cmd(client, 'room:rematch')).ok, true);
  assert.equal((await cmd(clients[0], 'room:start')).ok, false);
  assert.equal((await cmd(clients[2], 'room:rematch')).ok, true);
  assert.equal((await cmd(clients[0], 'room:start')).ok, true);
  assert.equal(room.phase, 'countdown');
  assert.deepEqual(
    room.players.map((p) => p.team),
    [0, 1, 0],
  );
  assert.ok(room.players.every((p) => p.alive && p.ultCharge === 0));
});
test('2v2 allows one player per team but blocks empty teams and unassigned room members', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client(),
    c = await f.client();
  const created = await cmd(a, 'room:create', { character: 'fox', mode: '2v2' });
  await cmd(b, 'room:join', { code: created.room.code, character: 'krecik' });
  const room = f.arena.rooms.get(created.room.code);
  await cmd(a, 'room:team', { team: 0 });
  await cmd(b, 'room:team', { team: 0 });
  await cmd(a, 'room:ready');
  await cmd(b, 'room:ready');
  assert.equal((await cmd(a, 'room:start')).ok, false);
  assert.equal(room.phase, 'lobby');
  await cmd(b, 'room:team', { team: 1 });
  await cmd(c, 'room:join', { code: room.code, character: 'janosik' });
  await cmd(a, 'room:ready');
  await cmd(b, 'room:ready');
  assert.equal((await cmd(a, 'room:start')).ok, false);
  await cmd(c, 'room:leave');
  f.advance();
  await cmd(a, 'room:ready');
  await cmd(b, 'room:ready');
  assert.equal((await cmd(a, 'room:start')).ok, true);
  assert.equal(room.players.length, 2);
});
