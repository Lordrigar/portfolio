import assert from 'node:assert/strict';
import test from 'node:test';
import { stickInput } from '../src/games/karczmageddon/client/input/stick-input.mjs';
test('stick preserves analog direction, dead zone and physical rim measurements at both control sizes', () => {
  for (const width of [105, 116]) {
    const travel = (width - 46) / 2 - 3;
    assert.deepEqual(stickInput(0, 0, travel), { x: 0, z: 0, atEdge: false });
    for (const pull of [0.2, 0.5, 0.95, 0.999]) {
      const sample = stickInput(
        (travel * pull) / Math.SQRT2,
        (-travel * pull) / Math.SQRT2,
        travel,
      );
      assert.equal(sample.atEdge, false);
      assert.ok(Math.abs(Math.hypot(sample.x, sample.z) - pull) < 1e-8);
    }
    assert.equal(stickInput(travel, 0, travel).atEdge, true);
    assert.deepEqual(stickInput(travel * 2, 0, travel), { x: 1, z: 0, atEdge: true });
    assert.equal(stickInput(travel * 0.3, 0, travel).atEdge, false);
  }
});

import { createMouseAttack } from '../src/games/karczmageddon/client/input/mouse-attack.mjs';
import { parseInput } from '../src/games/karczmageddon/shared/network/protocol.mjs';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';
test('mouse hold previews, release fires once with frozen aim; cancellation does not fire', () => {
  const mouse = createMouseAttack(),
    input = { aimX: 1, aimZ: 0, targetX: -1, targetZ: -6.5 };
  mouse.begin();
  assert.equal(mouse.aiming, true);
  assert.equal(mouse.read().fireSeq, 0);
  mouse.release(input);
  assert.equal(mouse.aiming, false);
  assert.equal(mouse.read().fireSeq, 1);
  input.targetX = 10;
  input.aimX = -1;
  assert.equal(mouse.read().fireTargetX, -1);
  assert.equal(mouse.read().fireAimX, 1);
  mouse.release(input);
  assert.equal(mouse.read().fireSeq, 1);
  mouse.begin();
  mouse.cancel(true);
  mouse.release(input);
  assert.equal(mouse.read().fireSeq, 0);
  mouse.begin();
  mouse.release(input);
  assert.equal(mouse.read().fireSeq, 2);
  mouse.resetSession();
  assert.equal(mouse.read().fireSeq, 0);
});
test('release commands deduplicate at the server, keep captured target, and do not queue through cooldown/stun', () => {
  const p = {
    id: 'f',
    team: 0,
    character: 'fox',
    alive: true,
    connected: true,
    hp: 100,
    maxHp: 100,
    x: -4,
    z: -6.5,
    aimX: -1,
    aimZ: 0,
    input: {
      attack: false,
      fireSeq: 1,
      fireAimX: 1,
      fireAimZ: 0,
      fireTargetX: -1,
      fireTargetZ: -6.5,
    },
  };
  const w = { players: [p] };
  stepCombat(w, 1 / 30, 1000);
  assert.equal(p.attackSeq, 1);
  assert.ok(w.projectiles[0].vx > 0);
  for (let i = 1; i < 30; i++) stepCombat(w, 1 / 30, 1000 + (i * 1000) / 30);
  assert.equal(p.attackSeq, 1);
  assert.ok(Math.abs(w.zones[0].x + 1) < 1e-6);
  p.input.fireSeq = 2;
  p.nextAttackAt = 5000;
  stepCombat(w, 1 / 30, 2100);
  stepCombat(w, 1 / 30, 5100);
  assert.equal(p.attackSeq, 1);
  p.input.fireSeq = 3;
  p.stunUntil = 6000;
  stepCombat(w, 1 / 30, 5200);
  stepCombat(w, 1 / 30, 6100);
  assert.equal(p.attackSeq, 1);
  p.input.fireSeq = 4;
  stepCombat(w, 1 / 30, 6200);
  assert.equal(p.attackSeq, 2);
  const packet = { seq: 1, moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, attack: false };
  assert.equal(parseInput({ ...packet, fireSeq: 1 }), null);
  assert.equal(parseInput({ ...packet, fireSeq: 1, fireAimX: Infinity, fireAimZ: 0 }), null);
  assert.equal(
    parseInput({
      ...packet,
      fireSeq: 1,
      fireAimX: 1,
      fireAimZ: 0,
      fireTargetX: NaN,
      fireTargetZ: 0,
    }),
    null,
  );
});
