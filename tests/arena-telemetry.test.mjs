import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { io } from 'socket.io-client';
import {
  histogram,
  sample,
  merge,
  summary,
  validClientSummary,
} from '../src/games/karczmageddon/shared/network/telemetry.mjs';
import { createClientTelemetry } from '../src/games/karczmageddon/client/telemetry/telemetry.mjs';
import { createLog } from '../src/games/karczmageddon/server/telemetry.ts';
import { attachArenaServer } from '../src/games/karczmageddon/server/arena-server.ts';
import { SOCKET_PATH } from '../src/games/karczmageddon/shared/network/protocol.mjs';
import { buildReport } from '../scripts/report-karczmageddon.mjs';
test('client summaries merge real frame samples, RTT variation, corrections and stream resets', () => {
  let now = 0,
    visibility = 'visible';
  const t = createClientTelemetry({
    now: () => now,
    visible: () => visibility,
    viewport: () => ({ width: 800, height: 600, dpr: 1 }),
  });
  t.frame(0);
  t.frame(16);
  t.frame(32);
  t.frame(100);
  t.rtt(32);
  t.rtt(38);
  t.snapshot(1);
  now = 50;
  t.snapshot(3);
  t.correction(0.03);
  t.correction(0.1);
  t.correction(0.6);
  t.interpolate(true);
  t.interpolate(true);
  t.interpolate(false);
  t.interpolate(true);
  now = 5000;
  visibility = 'hidden';
  const a = t.take('visibility');
  assert.ok(validClientSummary(a));
  assert.equal(a.visibility, 'visible');
  assert.equal(a.counts.renderedFrames, 3);
  assert.equal(a.counts.longFrames, 1);
  assert.equal(a.counts.snapshotGaps, 1);
  assert.equal(a.counts.noticeableCorrections, 1);
  assert.equal(a.counts.interpolationUnderruns, 2);
  assert.equal(a.hist.rttDeltaMs.max, 6);
  t.resetStream();
  t.snapshot(9);
  now = 10000;
  const b = t.take();
  assert.equal(b.visibility, 'hidden');
  assert.equal(b.counts.snapshotGaps, undefined);
  assert.equal(b.counts.renderedFrames, undefined);
  const h = histogram();
  [10, 20, 30].forEach((n) => sample(h, n));
  const h2 = histogram();
  sample(h2, 100);
  merge(h, h2);
  assert.equal(summary(h).count, 4);
  assert.equal(summary(h).avg, 40);
  assert.equal(summary(h).p95, 100);
  assert.equal(validClientSummary({ ...a, hist: { ...a.hist, evil: {} } }), null);
  assert.equal(validClientSummary({ ...a, counts: { inputSent: Infinity } }), null);
  const scrubbed = validClientSummary({
    ...a,
    token: 'secret',
    roomId: 'fake',
    viewport: { ...a.viewport, ua: 'private' },
  });
  assert.ok(!JSON.stringify(scrubbed).includes('secret'));
  assert.equal(scrubbed.roomId, undefined);
});
test('log rotates, retains a bounded file set, drains on close and tolerates disk errors', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'arena-telemetry-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const log = createLog({ directory: dir, maxBytes: 150, keep: 2 });
  for (let i = 0; i < 8; i++) {
    log.record({ schema: 1, n: i, padding: 'x'.repeat(80) });
    await new Promise((r) => setImmediate(r));
  }
  await log.close();
  const files = await readdir(dir);
  assert.equal(files.length, 2);
  const lines = (await Promise.all(files.map((f) => readFile(path.join(dir, f), 'utf8')))).join('');
  assert.ok(lines.includes('"n":7'));
  for (const line of lines.trim().split('\n')) JSON.parse(line);
  const bad = createLog({
    directory: dir,
    write: async () => {
      throw Error('disk full');
    },
  });
  bad.record({ test: 1 });
  await bad.close();
  assert.equal(bad.health.writeErrors, 1);
  assert.ok(bad.health.dropped >= 1);
  let release;
  const blocked = new Promise((r) => (release = r));
  const bounded = createLog({ directory: dir, maxQueue: 2, write: () => blocked });
  for (let i = 0; i < 20; i++) bounded.record({ i });
  release();
  await bounded.close();
  assert.ok(bounded.health.dropped >= 17);
});
test('server telemetry derives identity, excludes secrets, rate limits and reports lifecycle with server measurements', async (t) => {
  const records = [],
    http = createServer();
  let now = 1000;
  const arena = attachArenaServer(http, {
    manual: true,
    now: () => now,
    telemetry: {
      sink: {
        record: (r) => records.push(r),
        health: { dropped: 0, writeErrors: 0 },
        close: async () => {},
      },
    },
  });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const s = io(`http://127.0.0.1:${http.address().port}`, {
    path: SOCKET_PATH,
    transports: ['websocket'],
    forceNew: true,
  });
  await once(s, 'connect');
  t.after(async () => {
    s.disconnect();
    await arena.close();
  });
  const cmd = (name, p = {}) => s.timeout(2000).emitWithAck(name, p);
  const c = await cmd('room:practice', { character: 'fox', nickname: 'private nickname' });
  const client = createClientTelemetry({
    now: () => 5000,
    visible: () => 'visible',
    viewport: () => ({ width: 800, height: 600, dpr: 1 }),
  });
  client.frame(0);
  client.frame(16);
  const data = client.take();
  assert.equal(
    (await cmd('telemetry:summary', { ...data, token: c.token, roomId: 'fake', playerId: 'fake' }))
      .ok,
    true,
  );
  assert.equal((await cmd('telemetry:summary', data)).ok, false);
  const received = once(arena.io.sockets.sockets.get(s.id), 'player:input');
  s.emit('player:input', { seq: 1, moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, attack: false });
  await received;
  arena.step(now);
  now += 300;
  arena.step(now);
  await cmd('telemetry:ping');
  arena.sendSnapshots();
  arena.telemetry.flush(arena.rooms);
  const row = records.find((r) => r.type === 'client-window');
  assert.equal(row.playerId, c.playerId);
  assert.notEqual(row.roomId, 'fake');
  assert.ok(row.sessionId);
  assert.ok(records.some((r) => r.type === 'server-window'));
  assert.equal(records.filter((r) => r.type === 'player-window').length, 1);
  assert.ok(
    records
      .filter((r) => r.type === 'player-window')
      .every(
        (r) => r.phase === 'playing' && r.roomId === row.roomId && r.sessionId === row.sessionId,
      ),
  );
  assert.ok(records.some((r) => r.type === 'player-window' && r.counts.staleInputTimeouts === 1));
  const raw = JSON.stringify(records);
  assert.equal(raw.includes(c.token), false);
  assert.equal(raw.includes(c.room.code), false);
  assert.equal(raw.includes('private nickname'), false);
  const report = buildReport(records, { session: row.sessionId });
  assert.ok(report.groups.some((g) => g.source === 'client-window'));
  assert.ok(report.timeline.some((e) => e.type === 'join-or-resume'));
  assert.equal(buildReport(records, { session: 'missing' }).records, 0);
});
