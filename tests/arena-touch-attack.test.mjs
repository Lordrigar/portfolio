import {
  AimResponse,
  touchAimResponse,
} from '../src/games/karczmageddon/client/input/aim-response.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createTouchAttack,
  touchPrimaryAim,
} from '../src/games/karczmageddon/client/input/touch-attack.mjs';
import { attackPreview } from '../src/games/karczmageddon/shared/abilities/ability-aim.mjs';
import { primaryAim } from '../src/games/karczmageddon/shared/attacks/primary-aim.mjs';
import { createMouseAttack } from '../src/games/karczmageddon/client/input/mouse-attack.mjs';
import { stickInput } from '../src/games/karczmageddon/client/input/stick-input.mjs';
import { neutralInput } from '../src/games/karczmageddon/shared/index.ts';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';
import { parseInput } from '../src/games/karczmageddon/shared/network/protocol.mjs';

test('analog touch targeting previews and lands Fox bottles at the selected distance for either team', () => {
  for (const team of [0, 1])
    for (const drag of [20, 30, 45, 60, 90]) {
      const sample = touchAimResponse.sample(drag, 0);
      const pull = sample.x;
      const p = {
        id: 'fox',
        character: 'fox',
        team,
        connected: true,
        alive: true,
        hp: 100,
        maxHp: 100,
        x: 0,
        z: -11,
        aimX: 1,
        aimZ: 0,
      };
      const input = neutralInput(),
        command = createMouseAttack();
      const aim = (x, z) => Object.assign(input, touchPrimaryAim(p, x, z, team));
      const stick = createTouchAttack({
        canUse: () => true,
        aim,
        release: (x, z) => {
          aim(x, z);
          command.begin();
          command.release(input);
        },
      });
      stick.begin();
      stick.update(pull, 0);
      const expected = (team === 1 ? -1 : 1) * 8.5 * Math.min(1, pull);
      assert.ok(Math.abs(attackPreview(p, input).area.x - expected) < 1e-6);
      assert.equal(command.read().fireSeq, 0);
      p.z = -10.5;
      stick.refresh();
      assert.equal(input.targetZ, -10.5);
      stick.finish();
      assert.equal(command.read().fireTargetX, expected);
      assert.equal(command.read().fireTargetZ, -10.5);
      p.input = parseInput({ ...input, ...command.read(), seq: 1 });
      const world = { players: [p] };
      stepCombat(world, 1 / 30, 1000);
      for (let i = 1; i < 40; i++) stepCombat(world, 1 / 30, 1000 + (i * 1000) / 30);
      assert.equal(p.attackSeq, 1);
      assert.ok(Math.abs(world.zones[0].x - expected) < 1e-6);
    }
});
test('aim response gives short throws more thumb travel, preserves direction and still reaches full range in every direction', () => {
  const half = touchAimResponse.sample(30, 0);
  assert.ok(half.x > 0.25 && half.x < 0.4);
  assert.equal(half.atEdge, false);
  assert.deepEqual(touchAimResponse.sample(8, 0), { x: 0, z: 0, atEdge: false });
  assert.equal(touchAimResponse.sample(60, 0).x, 1);
  assert.equal(touchAimResponse.sample(100, 0).x, 1);
  let previous = 0;
  for (let pixels = 9; pixels <= 60; pixels++) {
    const pull = touchAimResponse.sample(pixels, 0).x;
    assert.ok(pull > previous);
    previous = pull;
  }
  for (const angle of [0, Math.PI / 4, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const result = touchAimResponse.sample(Math.cos(angle) * 60, Math.sin(angle) * 60);
    assert.ok(Math.abs(Math.hypot(result.x, result.z) - 1) < 1e-10);
    assert.ok(Math.abs(result.x - Math.cos(angle)) < 1e-10);
    assert.ok(Math.abs(result.z - Math.sin(angle)) < 1e-10);
  }
  const custom = new AimResponse({ maxTravel: 100, deadZone: 0, exponent: 2 });
  assert.equal(custom.sample(50, 0).x, 0.25);
  // Movement keeps its original full-range physical knob response.
  assert.equal(stickInput(30, 0, 30).x, 1);
});
test('analog touch distance does not shorten melee or coin attack reach', () => {
  for (const character of ['krecik', 'janosik', 'gypsy-king']) {
    const p = { character, x: 0, z: 0, aimX: 1, aimZ: 0 };
    assert.equal(
      primaryAim(p, touchPrimaryAim(p, 0.25, 0, 0)).range,
      primaryAim(p, touchPrimaryAim(p, 1, 0, 0)).range,
    );
  }
});

test('all characters can hold and rotate the attack stick beyond multiple cooldowns without firing; release fires only once', () => {
  for (const character of ['fox', 'krecik', 'janosik', 'gypsy-king']) {
    const command = createMouseAttack(),
      input = neutralInput();
    const stick = createTouchAttack({
      canUse: () => true,
      aim: (x, z) => Object.assign(input, { aimX: x, aimZ: z }),
      release: (x, z) => {
        command.begin();
        command.release({ aimX: x, aimZ: z });
      },
    });
    const p = {
      id: 'me',
      character,
      team: 0,
      connected: true,
      alive: true,
      hp: 100,
      maxHp: 100,
      x: -4,
      z: -6.5,
      aimX: 1,
      aimZ: 0,
      input,
    };
    const world = { players: [p] };
    let seq = 0,
      now = 1000;
    const tick = () => {
      p.input = parseInput({ ...input, ...command.read(), seq: ++seq });
      stepCombat(world, 1 / 30, now);
      now += 1000 / 30;
    };
    stick.begin();
    for (let i = 0; i < 120; i++) {
      const sample = stickInput(i % 2 ? 70 : 15, i % 3 ? -70 : 0, 30);
      stick.update(sample.x, sample.z);
      tick();
      assert.equal(command.read().fireSeq, 0);
      assert.equal(p.attackSeq ?? 0, 0);
    }
    stick.update(0, -1);
    assert.equal(stick.finish(), true);
    assert.equal(stick.finish(), false);
    assert.equal(command.read().fireAimX, 0);
    assert.equal(command.read().fireAimZ, -1);
    assert.equal(command.read().fireTargetX, undefined);
    for (let i = 0; i < 90; i++) tick();
    assert.equal(p.attackSeq, 1, `${character} must not repeat after release or after cooldown`);
    stick.begin();
    stick.update(1, 0);
    stick.finish();
    tick();
    assert.equal(p.attackSeq, 2);
  }
});
test('centering, pointer cancellation and loss of availability discard the held attack without arming a later release', () => {
  let enabled = true,
    releases = 0;
  const stick = createTouchAttack({
    canUse: () => enabled,
    aim: () => {},
    release: () => releases++,
  });
  stick.begin();
  stick.update(1, 0);
  stick.update(0, 0);
  assert.equal(stick.finish(), false);
  stick.begin();
  stick.update(1, 0);
  stick.cancel();
  assert.equal(stick.finish(), false);
  stick.begin();
  stick.update(1, 0);
  enabled = false;
  assert.equal(stick.finish(), false);
  enabled = true;
  assert.equal(stick.finish(), false);
  stick.begin();
  stick.update(1, 0);
  enabled = false;
  stick.update(1, 0);
  enabled = true;
  assert.equal(stick.finish(), false);
  enabled = false;
  assert.equal(stick.begin(), false);
  enabled = true;
  stick.update(1, 0);
  assert.equal(stick.finish(), false);
  assert.equal(stick.aiming, false);
  assert.equal(stick.holding, false);
  assert.equal(releases, 0);
});
test('touch and mouse releases share one deduplication sequence and capture the final touch direction', () => {
  const commands = createMouseAttack(),
    aims = [];
  const stick = createTouchAttack({
    canUse: () => true,
    aim: (x, z) => aims.push([x, z]),
    release: (x, z) => {
      commands.begin();
      commands.release({ aimX: x, aimZ: z });
    },
  });
  commands.begin();
  commands.release({ aimX: 1, aimZ: 0, targetX: 9, targetZ: 4 });
  assert.equal(commands.read().fireSeq, 1);
  stick.begin();
  stick.update(-1, 0);
  assert.equal(stick.aiming, true);
  stick.update(0, 1);
  stick.finish();
  assert.equal(commands.read().fireSeq, 2);
  assert.equal(commands.read().fireAimX, 0);
  assert.equal(commands.read().fireAimZ, 1);
  assert.equal(commands.read().fireTargetX, undefined);
  assert.deepEqual(aims, [
    [-1, 0],
    [0, 1],
  ]);
  commands.begin();
  commands.release({ aimX: -1, aimZ: 0 });
  assert.equal(commands.read().fireSeq, 3);
});
