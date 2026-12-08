import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { io } from 'socket.io-client';
import { attachArenaServer } from '../src/games/karczmageddon/server/arena-server.ts';
import { SOCKET_PATH } from '../src/games/karczmageddon/shared/network/protocol.mjs';
import { SPAWNS } from '../src/games/karczmageddon/shared/world/map.mjs';
import { DT } from '../src/games/karczmageddon/shared/index.ts';
async function fixture(t) {
  let now = 1000;
  const http = createServer(),
    arena = attachArenaServer(http, { manual: true, now: () => now });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const clients = [];
  t.after(async () => {
    clients.forEach((client) => client.disconnect());
    await arena.close();
  });
  async function client() {
    const socket = io(`http://127.0.0.1:${http.address().port}`, {
      path: SOCKET_PATH,
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });
    clients.push(socket);
    await once(socket, 'connect');
    return socket;
  }
  return {
    arena,
    client,
    advance: (ms) => {
      now += ms;
      arena.step(now);
    },
    now: () => now,
  };
}
const command = (client, name, payload = {}) => client.timeout(2000).emitWithAck(name, payload);

async function chooseTeams(a, b) {
  assert.equal((await command(a, 'room:team', { team: 0 })).ok, true);
  assert.equal((await command(b, 'room:team', { team: 1 })).ok, true);
}

test('real clients enforce unique picks, capacity per room, and isolated room snapshots', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client(),
    c = await f.client();
  const created = await command(a, 'room:create', { character: 'fox', nickname: 'One' });
  assert.equal(created.ok, true);
  assert.equal(
    (await command(b, 'room:join', { code: created.room.code, character: 'fox' })).ok,
    false,
  );
  const joined = await command(b, 'room:join', { code: created.room.code, character: 'krecik' });
  assert.equal(joined.ok, true);
  assert.equal(
    (await command(c, 'room:join', { code: created.room.code, character: 'janosik' })).ok,
    false,
  );
  const other = await command(c, 'room:create', { character: 'gypsy-king' });
  const snapshot = once(c, 'world:snapshot');
  f.arena.sendSnapshots();
  const [data] = await snapshot;
  assert.equal(data.code, other.room.code);
  assert.equal(data.players.length, 1);
  assert.equal(JSON.stringify(data).includes(created.token), false);
  assert.equal((await command(a, 'room:select', { character: 'krecik' })).ok, false);
});

test('input flood cannot advance simulation time or submit position/health', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:create', { character: 'fox' });
  await command(b, 'room:join', { code: created.room.code, character: 'janosik' });
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  f.advance(3001);
  const serverSocket = f.arena.io.sockets.sockets.get(a.id);
  const received = new Promise((resolve) => {
    let count = 0;
    serverSocket.on('player:input', () => {
      if (++count === 50) resolve();
    });
  });
  for (let seq = 1; seq <= 50; seq++)
    a.emit('player:input', {
      seq,
      moveX: 100,
      moveZ: 0,
      aimX: 1,
      aimZ: 0,
      attack: false,
      x: 999,
      hp: 999,
    });
  await received;
  const player = f.arena.rooms
    .get(created.room.code)
    .players.find((p) => p.id === created.playerId);
  f.arena.step(f.now());
  assert.ok(Math.abs(player.x - (SPAWNS[0].x + 4.8 * DT)) < 1e-8);
  assert.equal(player.hp, 100);
  assert.equal(player.ack, 50);
  f.advance(1000);
  assert.equal(player.vx, 0);
});

test('resume uses a private token and disconnect reservations expire', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:create', { character: 'fox' });
  await command(b, 'room:join', { code: created.room.code, character: 'krecik' });
  const stopped = once(f.arena.io.sockets.sockets.get(a.id), 'disconnect');
  a.disconnect();
  await stopped;
  const c = await f.client();
  assert.equal(
    (await command(c, 'room:resume', { code: created.room.code, token: 'wrong' })).ok,
    false,
  );
  const resumed = await command(c, 'room:resume', {
    code: created.room.code,
    token: created.token,
  });
  assert.equal(resumed.playerId, created.playerId);
  const stoppedAgain = once(f.arena.io.sockets.sockets.get(c.id), 'disconnect');
  c.disconnect();
  await stoppedAgain;
  f.advance(15_001);
  assert.equal(f.arena.rooms.get(created.room.code).players.length, 1);
  assert.equal(
    (await command(b, 'room:resume', { code: created.room.code, token: created.token })).ok,
    false,
  );
});

test('real attack input produces authoritative bottle damage, poison and replicated zones', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:create', { character: 'fox' });
  await command(b, 'room:join', { code: created.room.code, character: 'janosik' });
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  f.advance(3001);
  const room = f.arena.rooms.get(created.room.code);
  Object.assign(room.players[0], { x: -4, z: -6.5 });
  Object.assign(room.players[1], { x: -2, z: -6.5 });
  const inputReceived = once(f.arena.io.sockets.sockets.get(a.id), 'player:input');
  a.emit('player:input', { seq: 1, moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, attack: true });
  await inputReceived;
  for (let i = 0; i < 10; i++) f.advance(1000 / 30);
  const snapshot = once(b, 'world:snapshot');
  f.arena.sendSnapshots();
  const [data] = await snapshot;
  assert.ok(data.players[1].hp < data.players[1].maxHp - 12);
  assert.ok(data.players[1].poisonUntil > f.now());
  assert.equal(data.zones.length, 1);
  assert.equal(data.players[0].attackSeq, 1);
});

test('three real round wins reset health/hazards and require both rematch votes', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:create', { character: 'fox' });
  await command(b, 'room:join', { code: created.room.code, character: 'gypsy-king' });
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  const room = f.arena.rooms.get(created.room.code);
  assert.equal(room.phase, 'countdown');
  f.advance(3001);
  for (let round = 1; round <= 3; round++) {
    assert.equal(room.phase, 'playing');
    Object.assign(room.players[0], { x: -4, z: -6.5 });
    Object.assign(room.players[1], { x: -2, z: -6.5, hp: 10 });
    const input = once(f.arena.io.sockets.sockets.get(a.id), 'player:input');
    a.emit('player:input', { seq: round, moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, attack: true });
    await input;
    for (let i = 0; i < 10; i++) f.advance(1000 / 30);
    assert.equal(room.scores[0], round);
    assert.equal(room.zones.length, 0);
    assert.equal(room.projectiles.length, 0);
    assert.equal(room.reveals.length, 0);
    if (round < 3) {
      assert.equal(room.phase, 'round-result');
      f.advance(3001);
      assert.equal(room.phase, 'countdown');
      assert.equal(room.players[1].alive, true);
      assert.equal(room.players[1].hp, room.players[1].maxHp);
      assert.equal(room.players[1].poisonUntil, 0);
      f.advance(3001);
    }
  }
  assert.equal(room.phase, 'results');
  assert.equal(room.winner, 0);
  await command(a, 'room:rematch');
  assert.equal(room.phase, 'results');
  await command(b, 'room:rematch');
  assert.equal(room.phase, 'results');
  await command(a, 'room:start');
  assert.equal(room.phase, 'countdown');
  assert.deepEqual(room.scores, [0, 0]);
  assert.equal(room.round, 1);
});
test('round ties award no point, match cap draws, and disconnect can forfeit', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:create', { character: 'fox' });
  await command(b, 'room:join', { code: created.room.code, character: 'janosik' });
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  f.advance(3001);
  const room = f.arena.rooms.get(created.room.code);
  f.advance(300_001);
  assert.equal(room.phase, 'round-result');
  assert.equal(room.reason, 'round-timeout');
  assert.deepEqual(room.scores, [0, 0]);
  f.advance(3001);
  f.advance(3001);
  room.players.forEach((p) => {
    p.alive = false;
  });
  f.advance(1);
  assert.equal(room.reason, 'simultaneous');
  assert.deepEqual(room.scores, [0, 0]);
  f.advance(room.matchEndsAt);
  assert.equal(room.phase, 'results');
  assert.equal(room.winner, null);
  await command(a, 'room:return');
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  f.advance(3001);
  const left = once(f.arena.io.sockets.sockets.get(b.id), 'disconnect');
  b.disconnect();
  await left;
  f.advance(15_001);
  assert.equal(room.phase, 'results');
  assert.equal(room.winner, 0);
  assert.equal(room.reason, 'forfeit');
});

test('ten-player global capacity includes disconnected reservations and releases expired slots', async (t) => {
  const f = await fixture(t),
    clients = [];
  for (let i = 0; i < 10; i++) {
    const socket = await f.client();
    clients.push(socket);
    assert.equal((await command(socket, 'room:create', { character: 'fox' })).ok, true);
  }
  const extra = await f.client();
  assert.equal((await command(extra, 'room:create', { character: 'fox' })).ok, false);
  const stopped = once(f.arena.io.sockets.sockets.get(clients[0].id), 'disconnect');
  clients[0].disconnect();
  await stopped;
  assert.equal((await command(extra, 'room:create', { character: 'fox' })).ok, false);
  f.advance(15001);
  assert.equal((await command(extra, 'room:create', { character: 'fox' })).ok, true);
  assert.equal(f.arena.metrics().players, 10);
});

test('snapshots and reconnect acknowledgements omit concealed enemy state; attack reveals are server-owned', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:create', { character: 'fox' });
  await command(b, 'room:join', { code: created.room.code, character: 'janosik' });
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  f.advance(3001);
  const room = f.arena.rooms.get(created.room.code),
    enemy = room.players[1];
  Object.assign(enemy, { x: 4, z: 8.2, hp: 75 });
  const read = async (socket) => {
    // Drain preceding socket writes before requesting a volatile world snapshot.
    await command(socket, 'room:select', { character: 'invalid' });
    const next = once(socket, 'world:snapshot', { signal: AbortSignal.timeout(2000) });
    f.arena.sendSnapshots();
    return (await next)[0];
  };
  const hidden = (await read(a)).players[1];
  assert.equal(hidden.visible, false);
  for (const key of [
    'x',
    'z',
    'vx',
    'vz',
    'hp',
    'alive',
    'aimX',
    'aimZ',
    'attackAt',
    'poisonUntil',
  ])
    assert.equal(Object.hasOwn(hidden, key), false, key);
  assert.equal((await read(b)).players[1].x, 4);
  const c = await f.client();
  const resumed = await command(c, 'room:resume', {
    code: created.room.code,
    token: created.token,
  });
  assert.equal(resumed.room.players[1].visible, false);
  assert.equal(Object.hasOwn(resumed.room.players[1], 'x'), false);
  const input = once(f.arena.io.sockets.sockets.get(b.id), 'player:input');
  b.emit('player:input', {
    seq: 1,
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: -1,
    attack: false,
    visible: true,
    concealed: false,
    reveals: [{ radius: 100 }],
    hp: 999,
    x: 999,
  });
  await input;
  f.advance(33);
  assert.equal((await read(c)).players[1].visible, false);
  assert.equal(enemy.hp, 75);
  assert.equal(enemy.x, 4);
  const attack = once(f.arena.io.sockets.sockets.get(b.id), 'player:input');
  b.emit('player:input', { seq: 2, moveX: 0, moveZ: 0, aimX: 0, aimZ: -1, attack: true });
  await attack;
  f.advance(33);
  const visible = await read(c);
  assert.equal(visible.players[1].visible, true);
  assert.equal(visible.players[1].hp, 75);
  assert.equal(visible.reveals.length, 1);
  enemy.input.attack = false;
  f.advance(1600);
  assert.equal((await read(c)).players[1].visible, false);
});

test('solo practice uses the same server simulation, cannot admit opponents and resets on character change', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:practice', { character: 'fox' });
  assert.equal(created.ok, true);
  assert.equal(created.room.practice, true);
  assert.equal(created.room.phase, 'playing');
  assert.equal(created.room.players[0].ultCharge, 0);
  assert.equal(
    (await command(b, 'room:join', { code: created.room.code, character: 'janosik' })).ok,
    false,
  );
  const room = f.arena.rooms.get(created.room.code),
    p = room.players[0];
  const received = once(f.arena.io.sockets.sockets.get(a.id), 'player:input');
  a.emit('player:input', { seq: 1, moveX: 1, moveZ: 0, aimX: 0, aimZ: -1, attack: true });
  await received;
  f.advance(33);
  assert.ok(p.x > SPAWNS[0].x);
  assert.equal(p.attackSeq, 1);
  assert.equal(room.reveals.length, 1);
  assert.equal((await command(a, 'practice:refill')).ok, true);
  assert.equal(p.ultCharge, 1000);
  assert.equal((await command(a, 'room:select', { character: 'krecik' })).ok, true);
  assert.equal(p.ultCharge, 0);
  assert.equal(p.hp, 145);
  assert.equal(p.x, SPAWNS[0].x);
  assert.equal(p.attackSeq, 0);
  assert.equal(room.reveals.length, 0);
  assert.equal(room.projectiles.length, 0);
  f.advance(700000);
  assert.equal(room.phase, 'playing');
  await command(a, 'room:leave');
  assert.equal(f.arena.rooms.size, 0);
});

test('real ability commands enforce charge, deduplicate casts, replicate stun and deny practice cheats in matches', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:create', { character: 'gypsy-king' });
  await command(b, 'room:join', { code: created.room.code, character: 'krecik' });
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  f.advance(3001);
  const room = f.arena.rooms.get(created.room.code),
    p = room.players[0],
    enemy = room.players[1];
  Object.assign(p, { x: -4, z: -6.5, aimX: 1, aimZ: 0 });
  Object.assign(enemy, { x: -1, z: -6.5 });
  async function input(seq, ultSeq) {
    const received = once(f.arena.io.sockets.sockets.get(a.id), 'player:input');
    a.emit('player:input', {
      seq,
      ultSeq,
      skillSeq: 0,
      moveX: 0,
      moveZ: 0,
      aimX: 1,
      aimZ: 0,
      attack: false,
      ultCharge: 1000,
      ultCost: 1,
      stunUntil: 999999,
    });
    await received;
    f.advance(33);
  }
  await input(1, 1);
  assert.equal(p.lecture, null);
  assert.equal(p.ultCost, 1000);
  assert.ok(p.ultCharge < 10);
  assert.equal((await command(a, 'practice:refill')).ok, false);
  p.ultCharge = 1000;
  await input(2, 2);
  assert.ok(p.lecture);
  assert.equal(p.ultCharge, 0);
  f.advance(501);
  assert.ok(enemy.stunUntil > f.now());
  await command(b, 'room:select', { character: 'invalid' });
  const next = once(b, 'world:snapshot', { signal: AbortSignal.timeout(2000) });
  f.arena.sendSnapshots();
  const [snapshot] = await next;
  assert.equal(snapshot.players[1].stunUntil, enemy.stunUntil);
  assert.equal(snapshot.players[0].actionName, 'UltimateLecture');
  const actionSeq = p.actionSeq;
  f.advance(3000);
  p.ultCharge = 1000;
  await input(3, 2);
  assert.equal(p.actionSeq, actionSeq);
  assert.equal(p.ultCharge, 1000);
});

test('nearby bush vision replicates only local enemies and never labels enemy concealment', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:create', { character: 'fox' });
  await command(b, 'room:join', { code: created.room.code, character: 'janosik' });
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  f.advance(3001);
  const room = f.arena.rooms.get(created.room.code),
    viewer = room.players[0],
    enemy = room.players[1];
  Object.assign(viewer, { x: 2.2, z: 8.2 });
  Object.assign(enemy, { x: 4.1, z: 8.2, hp: 75 });
  const read = async () => {
    await command(a, 'room:select', { character: 'invalid' });
    const next = once(a, 'world:snapshot', { signal: AbortSignal.timeout(2000) });
    f.arena.sendSnapshots();
    return (await next)[0];
  };
  const near = await read();
  assert.equal(near.players[1].visible, true);
  assert.equal(near.players[1].hp, 75);
  assert.equal(near.players[1].concealed, false);
  assert.equal(near.reveals.length, 0);
  enemy.x = 6.4;
  const far = (await read()).players[1];
  assert.equal(far.visible, false);
  assert.equal(Object.hasOwn(far, 'hp'), false);
  assert.equal(Object.hasOwn(far, 'x'), false);
  enemy.x = 4.1;
  viewer.alive = false;
  assert.equal((await read()).players[1].visible, false);
});

test('authoritative damage spots a hidden enemy, expires, and cannot be requested in client input', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const created = await command(a, 'room:create', { character: 'fox' });
  await command(b, 'room:join', { code: created.room.code, character: 'janosik' });
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  f.advance(3001);
  const room = f.arena.rooms.get(created.room.code),
    attacker = room.players[0],
    victim = room.players[1];
  Object.assign(attacker, { x: 0, z: 8.2 });
  Object.assign(victim, { x: 4, z: 8.2 });
  const read = async () => {
    await command(a, 'room:select', { character: 'invalid' });
    const next = once(a, 'world:snapshot', { signal: AbortSignal.timeout(2000) });
    f.arena.sendSnapshots();
    return (await next)[0];
  };
  assert.equal((await read()).players[1].visible, false);
  const forged = once(f.arena.io.sockets.sockets.get(b.id), 'player:input');
  b.emit('player:input', {
    seq: 1,
    moveX: 0,
    moveZ: 0,
    aimX: 1,
    aimZ: 0,
    attack: false,
    damageRevealUntil: 1e12,
  });
  await forged;
  f.advance(33);
  assert.equal(victim.damageRevealUntil, 0);
  assert.equal((await read()).players[1].visible, false);
  const hit = once(f.arena.io.sockets.sockets.get(a.id), 'player:input');
  a.emit('player:input', { seq: 1, moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, attack: true });
  await hit;
  for (let i = 0; i < 12; i++) f.advance(1000 / 30);
  const spotted = (await read()).players[1];
  assert.equal(spotted.visible, true);
  assert.ok(spotted.hp < spotted.maxHp);
  assert.equal(Object.hasOwn(spotted, 'damageRevealUntil'), false);
  f.advance(6000);
  const hidden = (await read()).players[1];
  assert.equal(hidden.visible, false);
  assert.equal(Object.hasOwn(hidden, 'hp'), false);
  assert.equal(Object.hasOwn(hidden, 'x'), false);
});

test('every character starts a new multiplayer match at zero charge in countdown and first combat snapshots', async (t) => {
  const f = await fixture(t),
    clients = await Promise.all(Array.from({ length: 4 }, () => f.client()));
  const created = await command(clients[0], 'room:create', { character: 'fox', mode: '2v2' });
  for (const [index, character] of ['krecik', 'janosik', 'gypsy-king'].entries())
    await command(clients[index + 1], 'room:join', { code: created.room.code, character });
  const room = f.arena.rooms.get(created.room.code);
  // A new match must discard any prior earned/refilled charge.
  room.players.forEach((p) => {
    p.ultCharge = 1000;
  });
  for (const [index, client] of clients.entries())
    assert.equal((await command(client, 'room:team', { team: index % 2 })).ok, true);
  for (const client of clients) await command(client, 'room:ready');
  assert.equal((await command(clients[0], 'room:start')).ok, true);
  assert.ok(room.players.every((p) => p.ultCharge === 0));
  await command(clients[0], 'telemetry:ping');
  const countdown = once(clients[0], 'world:snapshot', { signal: AbortSignal.timeout(2000) });
  f.arena.sendSnapshots();
  assert.ok((await countdown)[0].players.every((p) => p.ultCharge === 0));
  f.advance(3001);
  await command(clients[0], 'telemetry:ping');
  const combat = once(clients[0], 'world:snapshot', { signal: AbortSignal.timeout(2000) });
  f.arena.sendSnapshots();
  assert.ok((await combat)[0].players.every((p) => p.ultCharge >= 0 && p.ultCharge < 10));
});

test('60 and 144 FPS clients have identical authoritative movement, attacks, cooldowns and ultimate charge', async (t) => {
  const { createLocalMovement } =
    await import('../src/games/karczmageddon/client/network/local-movement.mjs');
  const { neutralInput, FIGHTERS } = await import('../src/games/karczmageddon/shared/index.ts');
  const f = await fixture(t),
    clients = [];
  for (const fps of [60, 144]) {
    const socket = await f.client(),
      created = await command(socket, 'room:practice', { character: 'fox' });
    assert.equal(created.ok, true);
    const room = f.arena.rooms.get(created.room.code),
      player = room.players[0],
      presentation = createLocalMovement();
    presentation.reset({ ...player, now: f.now() }, 0);
    clients.push({ fps, socket, room, player, presentation, nextFrame: 1000 / fps, frames: 0 });
  }
  for (let tick = 0; tick < 90; tick++) {
    const elapsed = tick * DT * 1000;
    for (const client of clients) {
      const input = {
        ...neutralInput(),
        seq: tick + 1,
        moveX: 1,
        fireSeq: tick >= 30 ? 2 : 1,
        fireAimX: 0,
        fireAimZ: -1,
        fireTargetX: tick >= 30 ? 4.8 : 0,
        fireTargetZ: 9,
        skillSeq: tick >= 15 ? 1 : 0,
        targetX: client.player.x,
        targetZ: client.player.z,
      };
      // Rendering can run several times between sends, but cannot move the server actor.
      const before = client.player.x;
      while (client.nextFrame <= elapsed + 1e-6) {
        client.presentation.frame(input, client.nextFrame);
        client.frames++;
        client.nextFrame += 1000 / client.fps;
      }
      assert.equal(client.player.x, before);
      const received = once(f.arena.io.sockets.sockets.get(client.socket.id), 'player:input');
      client.socket.emit('player:input', input);
      await received;
      client.presentation.sent(input, elapsed);
    }
    f.advance(DT * 1000);
    for (const c of clients)
      c.presentation.reconcile({ ...c.player, now: f.now() }, (tick + 1) * DT * 1000);
    const fields = (p) => ({
      x: p.x,
      z: p.z,
      hp: p.hp,
      attackSeq: p.attackSeq,
      nextAttackAt: p.nextAttackAt,
      skillReadyAt: p.skillReadyAt,
      ultCharge: p.ultCharge,
    });
    assert.deepEqual(fields(clients[0].player), fields(clients[1].player));
  }
  assert.ok(clients[1].frames > clients[0].frames * 2);
  for (const c of clients) {
    assert.ok(Math.abs(c.player.x - FIGHTERS.fox.speed * 3) < 1e-8);
    assert.equal(c.player.attackSeq, 2);
    assert.ok(Math.abs(c.player.ultCharge - 30) < 1e-8);
  }
});

test('pickup state and timed buffs replicate from the server; forged collection/buff inputs cannot grant them', async (t) => {
  const f = await fixture(t),
    a = await f.client(),
    b = await f.client();
  const made = await command(a, 'room:create', { character: 'fox' });
  await command(b, 'room:join', { code: made.room.code, character: 'krecik' });
  await chooseTeams(a, b);
  await command(a, 'room:ready');
  await command(b, 'room:ready');
  await command(a, 'room:start');
  f.advance(3001);
  const room = f.arena.rooms.get(made.room.code),
    p = room.players[0];
  assert.equal(room.pickups.length, 2);
  const received = once(f.arena.io.sockets.sockets.get(a.id), 'player:input');
  a.emit('player:input', {
    seq: 1,
    moveX: 0,
    moveZ: 0,
    aimX: 1,
    aimZ: 0,
    attack: false,
    pickupId: 'center-damage',
    pickupEffects: [{ type: 'damage-boost', magnitude: 100, expiresAt: 999999 }],
    hp: 999,
  });
  await received;
  f.advance(33);
  assert.equal(p.pickupEffects.length, 0);
  assert.equal(p.hp, 100);
  assert.ok(room.pickups.every((p) => p.available));
  Object.assign(p, { x: room.pickups[1].x, z: room.pickups[1].z });
  f.advance(33);
  const snap = once(a, 'world:snapshot', { signal: AbortSignal.timeout(2000) });
  f.arena.sendSnapshots();
  const [state] = await snap;
  assert.equal(state.pickups[1].available, false);
  assert.equal(state.pickups[1].respawnAt, null);
  const effect = state.players.find((q) => q.id === p.id).pickupEffects[0];
  assert.equal(effect.type, 'damage-boost');
  assert.equal(effect.magnitude, 1.3);
  assert.equal(effect.expiresAt - effect.startedAt, 15000);
  Object.assign(p, { x: 0, z: 12 });
  f.advance(15001);
  assert.equal(p.pickupEffects.length, 0);
  assert.equal(room.pickups[1].available, false);
});

test('host adds/removes team bots with exclusive picks, auto readiness, movement and safe rematches', async (t) => {
  const f = await fixture(t),
    host = await f.client(),
    guest = await f.client(),
    intruder = await f.client();
  const made = await command(host, 'room:create', { character: 'fox', mode: '2v2' });
  await command(guest, 'room:join', { code: made.room.code, character: 'janosik' });
  await chooseTeams(host, guest);
  assert.equal((await command(guest, 'room:bot:add', { team: 0 })).ok, false);
  assert.equal((await command(host, 'room:bot:add', { team: 0, character: 'fox' })).ok, false);
  assert.equal((await command(host, 'room:bot:add', { team: 0, character: 'krecik' })).ok, true);
  const room = f.arena.rooms.get(made.room.code),
    bot = room.players.find((p) => p.bot);
  assert.equal(bot.ready, true);
  assert.equal(room.players.find((p) => p.id === made.playerId).ready, false);
  assert.equal((await command(host, 'room:bot:add', { team: 0 })).ok, false);
  assert.equal((await command(intruder, 'room:resume', { code: room.code, token: '' })).ok, false);
  assert.equal((await command(guest, 'room:bot:remove', { playerId: bot.id })).ok, false);
  assert.equal(
    (await command(host, 'room:bot:remove', { playerId: room.players[1].id })).ok,
    false,
  );
  assert.equal((await command(host, 'room:bot:remove', { playerId: bot.id })).ok, true);
  assert.equal((await command(host, 'room:bot:add', { team: 0 })).ok, true);
  assert.equal((await command(host, 'room:bot:add', { team: 1 })).ok, true);
  assert.equal(room.players.length, 4);
  assert.equal(new Set(room.players.map((p) => p.character)).size, 4);
  await command(host, 'room:ready');
  assert.equal((await command(host, 'room:start')).ok, false);
  await command(guest, 'room:ready');
  assert.equal((await command(host, 'room:start')).ok, true);
  assert.equal(
    (await command(host, 'room:bot:remove', { playerId: room.players.find((p) => p.bot).id })).ok,
    false,
  );
  f.advance(3001);
  const positions = room.players.filter((p) => p.bot).map((p) => ({ x: p.x, z: p.z }));
  for (let i = 0; i < 30; i++) f.advance(1000 / 30);
  assert.ok(
    room.players
      .filter((p) => p.bot)
      .some((p, i) => Math.hypot(p.x - positions[i].x, p.z - positions[i].z) > 1),
  );
  await command(host, 'telemetry:ping');
  const next = once(host, 'world:snapshot', { signal: AbortSignal.timeout(2000) });
  f.arena.sendSnapshots();
  const [snapshot] = await next;
  assert.equal(snapshot.players.filter((p) => p.bot).length, 2);
  room.players.filter((p) => p.team === 1).forEach((p) => (p.alive = false));
  room.scores[0] = room.settings.wins - 1;
  f.advance(33);
  assert.equal(room.phase, 'results');
  await command(host, 'room:rematch');
  await command(guest, 'room:rematch');
  assert.equal((await command(host, 'room:start')).ok, true);
});

test('a human can duel a bot; bots never become host, consume client sessions or keep abandoned rooms alive', async (t) => {
  const f = await fixture(t),
    host = await f.client(),
    guest = await f.client();
  const made = await command(host, 'room:create', { character: 'fox' });
  await command(host, 'room:team', { team: 0 });
  assert.equal((await command(host, 'room:bot:add', { team: 1 })).ok, true);
  const room = f.arena.rooms.get(made.room.code),
    bot = room.players.find((p) => p.bot);
  assert.equal(room.hostId, made.playerId);
  assert.equal(bot.socketId, '');
  await command(host, 'room:ready');
  assert.equal((await command(host, 'room:start')).ok, true);
  f.advance(3001);
  await command(host, 'room:leave');
  assert.equal(f.arena.rooms.has(room.code), false);
  const second = await command(host, 'room:create', { character: 'fox', mode: '2v2' });
  await command(guest, 'room:join', { code: second.room.code, character: 'janosik' });
  await command(host, 'room:bot:add', { team: 0 });
  const r = f.arena.rooms.get(second.room.code);
  await command(host, 'room:leave');
  assert.equal(r.hostId, r.players.find((p) => !p.bot).id);
  await command(guest, 'room:leave');
  assert.equal(f.arena.rooms.has(r.code), false);
});
