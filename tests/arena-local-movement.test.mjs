import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalMovement } from '../src/games/karczmageddon/client/network/local-movement.mjs';
import { FIGHTERS, neutralInput } from '../src/games/karczmageddon/shared/index.ts';
import { resolvePosition } from '../src/games/karczmageddon/shared/physics/movement.mjs';
const player = (extra = {}) => ({
  id: 'me',
  character: 'fox',
  x: 0,
  z: 12,
  alive: true,
  hp: 100,
  aimX: 1,
  aimZ: 0,
  vx: 0,
  vz: 0,
  now: 1000,
  ack: 0,
  ...extra,
});
const move = { ...neutralInput(), moveX: 1 };

test('local motion advances each rendered frame, independent of input packet rate and display refresh', () => {
  for (const hz of [30, 60, 120, 144]) {
    const p = createLocalMovement();
    p.reset(player(), 0);
    let value;
    for (let i = 1; i <= hz / 5; i++) value = p.frame(move, (i * 1000) / hz);
    const elapsed = (Math.floor(hz / 5) * 1000) / hz;
    assert.ok(Math.abs(value.x - (FIGHTERS.fox.speed * elapsed) / 1000) < 1e-8);
  }
  const p = createLocalMovement();
  p.reset(player(), 0);
  const a = p.frame(move, 1000 / 120),
    b = p.frame(move, 2000 / 120);
  assert.ok(a.x > 0 && b.x > a.x);
  assert.ok(b.x - a.x < 0.05);
});

test('jittered server corrections do not snap the local character backwards and stationary error converges', () => {
  const p = createLocalMovement();
  p.reset(player(), 0);
  const before = p.frame(move, 40);
  const result = p.reconcile(player({ x: 0.12, now: 1033, ack: 1 }), 40);
  assert.ok(Math.abs(result.value.x - before.x) < 1e-10);
  assert.ok(result.correction > 0);
  const next = p.frame(move, 48);
  assert.ok(next.x > before.x);
  const stopped = p.reconcile(player({ x: 0.16, now: 1050, ack: 2 }), 50).value;
  let value = stopped;
  for (let t = 60; t <= 240; t += 10) value = p.frame(neutralInput(), t);
  assert.ok(Math.abs(value.x - 0.16) < Math.abs(stopped.x - 0.16));
  assert.ok(Math.abs(value.x - 0.16) < 0.01);
});

test('replay uses time held, not one tick per packet; acknowledgements discard history', () => {
  const replay = (count) => {
    const p = createLocalMovement();
    p.reset(player(), 0);
    for (let i = 0; i < count; i++) p.sent({ ...move, seq: i + 1 }, (i * 60) / count);
    p.reconcile(player({ now: 1060, ack: 0 }), 60);
    p.frame(move, 60);
    // Reconciliation preserves the shown position; let the visual offset settle.
    for (let t = 70; t <= 260; t += 10) p.frame(neutralInput(), t);
    return { p, value: p.frame(neutralInput(), 270) };
  };
  const sparse = replay(2),
    dense = replay(6);
  assert.ok(Math.abs(sparse.value.x - dense.value.x) < 1e-8);
  assert.ok(Math.abs(sparse.value.x - 0.288) < 0.025);
  dense.p.reconcile(player({ x: 0.288, now: 1270, ack: 6 }), 270);
  assert.equal(dense.p.pendingCount, 0);
});

test('authoritative death, respawn, teleport and character change reset presentation; clear drops commands', () => {
  const p = createLocalMovement();
  p.reset(player(), 0);
  p.sent({ ...move, seq: 1 }, 0);
  p.frame(move, 20);
  assert.equal(p.reconcile(player({ x: 8, now: 1020, ack: 1 }), 20).value.x, 8);
  assert.equal(p.reconcile(player({ x: 7, alive: false, now: 1030 }), 30).value.x, 7);
  assert.equal(p.frame(move, 40).x, 7);
  assert.equal(p.reconcile(player({ x: -2, now: 1050 }), 50).value.x, -2);
  assert.equal(p.reconcile(player({ x: 3, character: 'janosik', now: 1060 }), 60).value.x, 3);
  p.clear();
  assert.equal(p.pendingCount, 0);
  assert.equal(p.frame(move, 100), null);
});

test('prediction obeys cover, slow, stun and server ability locks, and freezes on missing snapshots', () => {
  const p = createLocalMovement();
  p.reset(player({ slowUntil: 1200 }), 0);
  assert.ok(Math.abs(p.frame(move, 100).x - 0.408) < 1e-8);
  p.reset(player({ stunUntil: 1200 }), 0);
  assert.equal(p.frame(move, 100).x, 0);
  for (const lock of ['charge', 'leap', 'lecture']) {
    p.reset(player({ [lock]: true }), 0);
    assert.equal(p.frame(move, 100).x, 0);
  }
  p.reset(player({ x: 23 }), 0);
  const edge = p.frame(move, 100);
  assert.deepEqual(resolvePosition(edge.x, edge.z), { x: edge.x, z: edge.z });
  p.reset(player(), 0);
  const fresh = p.frame(move, 100),
    stale = p.frame(move, 1000);
  assert.equal(stale.x, fresh.x);
  assert.equal(stale.vx, 0);
  // Receiving a snapshot after a suspended tab uses its position immediately.
  assert.equal(p.reconcile(player({ x: 1, now: 2000 }), 1000).value.x, 1);
});

// Exercise recurring reconciliation, not only a single hand-picked correction.
test('steady walking remains continuous across irregular snapshots and settles after release', () => {
  const p = createLocalMovement();
  p.reset(player(), 0);
  let shown = player(),
    seq = 0,
    nextSend = 0,
    nextSnapshot = 50,
    previous = 0;
  const stamps = [];
  for (let t = 10; t <= 1600; t += 10) {
    const input = t <= 900 ? move : neutralInput();
    if (t >= nextSend) {
      stamps.push({ seq: ++seq, at: t });
      p.sent({ ...input, seq }, t);
      nextSend = t + 30;
    }
    if (t >= nextSnapshot) {
      const serverTime = Math.max(0, Math.floor((t - 20) / (1000 / 30)) * (1000 / 30));
      const ack = stamps.filter((s) => s.at <= serverTime).at(-1)?.seq ?? 0;
      const x = (4.8 * Math.min(900, serverTime)) / 1000;
      const corrected = p.reconcile(player({ x, ack, now: 1000 + serverTime }), t).value;
      assert.ok(
        Math.abs(corrected.x - shown.x) < 0.09,
        'snapshot only advances the elapsed frame interval',
      );
      nextSnapshot = t + [40, 70, 50][Math.floor(t / 50) % 3];
    }
    shown = p.frame(input, t);
    if (t > 100 && t < 850) {
      assert.ok(shown.x > previous, 'held movement must advance on each frame');
      assert.ok(shown.x - previous < 0.09, 'no packet-sized jumps');
    }
    previous = shown.x;
  }
  assert.ok(
    Math.abs(shown.x - 4.32) < 0.01,
    'release converges to the authoritative resting position',
  );
});

test('15–240 FPS presentation covers the same elapsed distance without mutating authoritative state', () => {
  for (const character of Object.keys(FIGHTERS))
    for (const hz of [15, 30, 60, 90, 120, 144, 240])
      for (const slow of [false, true]) {
        const snapshot = Object.freeze(player({ character, slowUntil: slow ? 5000 : 0 }));
        const prediction = createLocalMovement();
        prediction.reset(snapshot, 0);
        let value;
        // Exactly 200ms for every refresh rate, including a final partial frame.
        for (let frame = 1; (frame * 1000) / hz < 200; frame++)
          value = prediction.frame(move, (frame * 1000) / hz);
        value = prediction.frame(move, 200);
        const expected = FIGHTERS[character].speed * 0.2 * (slow ? 0.85 : 1);
        assert.ok(Math.abs(value.x - expected) < 1e-8, `${character}, ${hz} FPS, slow=${slow}`);
        assert.equal(snapshot.x, 0);
        assert.equal(snapshot.vx, 0);
        assert.equal(snapshot.now, 1000);
      }
});
