import assert from 'node:assert/strict';
import test from 'node:test';
import {
  abilityReady,
  createAbilityInput,
} from '../src/games/karczmageddon/client/input/ability-input.mjs';
import { neutralInput } from '../src/games/karczmageddon/shared/index.ts';
const player = (extra) => ({
  alive: true,
  connected: true,
  character: 'fox',
  skillReadyAt: 0,
  ultCharge: 0,
  skillAck: 0,
  ultAck: 0,
  ...extra,
});

test('cooldown and empty ultimate attempts flash feedback without aiming, commands or deferred release casts', () => {
  const input = neutralInput(),
    controls = createAbilityInput(input),
    flashes = [];
  controls.subscribeRejected((kind) => flashes.push(kind));
  controls.sync(player({ skillReadyAt: 2000 }), 1000, true);
  assert.equal(controls.begin('skill'), false);
  assert.equal(controls.begin('ult'), false);
  assert.equal(controls.aiming, null);
  assert.deepEqual(flashes, ['skill', 'ult']);
  // Becoming ready while the rejected key/button is held cannot arm a cast.
  controls.sync(player({ ultCharge: 1000 }), 2100, true);
  assert.equal(controls.finish('skill'), false);
  assert.equal(controls.finish('ult'), false);
  assert.equal(input.skillSeq, 0);
  assert.equal(input.ultSeq, 0);
  assert.equal(controls.begin('skill'), true);
  assert.equal(controls.finish('skill'), true);
  assert.equal(input.skillSeq, 1);
});
test('repeat taps wait for the server acknowledgement, then respect the confirmed cooldown', () => {
  const input = neutralInput(),
    controls = createAbilityInput(input);
  controls.sync(player(), 1000, true);
  controls.begin('skill');
  controls.finish('skill');
  assert.equal(controls.isPending('skill'), true);
  assert.equal(controls.begin('skill'), false);
  assert.equal(input.skillSeq, 1);
  controls.sync(player({ skillAck: 0 }), 1050, true);
  assert.equal(controls.begin('skill'), false);
  controls.sync(player({ skillAck: 1, skillReadyAt: 10000 }), 1100, true);
  assert.equal(controls.isPending('skill'), false);
  assert.equal(controls.begin('skill'), false);
  controls.sync(player({ skillAck: 1, skillReadyAt: 10000 }), 10000, true);
  assert.equal(controls.begin('skill'), true);
});
test('losing readiness while aiming cancels the preview and release cannot cast', () => {
  const input = neutralInput(),
    controls = createAbilityInput(input);
  for (const state of [
    { stunUntil: 2000 },
    { alive: false },
    { connected: false },
    { leap: {} },
    { lecture: {} },
    { actionLockUntil: 2000 },
    { axeAway: true },
  ]) {
    controls.sync(player(), 1000, true);
    assert.equal(controls.begin('skill'), true);
    controls.sync(player(state), 1100, true);
    assert.equal(controls.aiming, null);
    assert.equal(controls.finish('skill'), false);
  }
  assert.equal(input.skillSeq, 0);
  controls.sync(player({ ultCharge: 1000 }), 1000, true);
  controls.begin('ult');
  controls.sync(player({ ultCharge: 0 }), 1050, true);
  assert.equal(controls.aiming, null);
  assert.equal(controls.finish('ult'), false);
  assert.equal(input.ultSeq, 0);
});
test('Krecik can stop and stomp during charge cooldown but cannot aim an ultimate while charging', () => {
  const p = player({
    character: 'krecik',
    charge: {},
    skillReadyAt: 10000,
    actionLockUntil: 1200,
    ultCharge: 1000,
  });
  assert.equal(abilityReady(p, 'skill', 1000), true);
  assert.equal(abilityReady(p, 'ult', 1000), false);
  assert.equal(abilityReady({ ...p, stunUntil: 2000 }, 'skill', 1000), false);
  const input = neutralInput(),
    controls = createAbilityInput(input);
  controls.sync(p, 1000, true);
  controls.begin('skill');
  assert.equal(controls.finish('skill'), true);
  assert.equal(input.skillSeq, 1);
});
test('active ultimates and disabled/hidden input cannot aim; cancel/reset never sends a cast', () => {
  let visible = true;
  const input = neutralInput(),
    controls = createAbilityInput(input, () => visible);
  controls.sync(player({ ultCharge: 1000, ultimateUntil: 2000 }), 1000, true);
  assert.equal(controls.begin('ult'), false);
  controls.sync(player({ ultCharge: 1000 }), 1000, false);
  assert.equal(controls.begin('ult'), false);
  controls.sync(player({ ultCharge: 1000 }), 1000, true);
  visible = false;
  assert.equal(controls.begin('ult'), false);
  visible = true;
  controls.begin('ult');
  controls.cancel();
  assert.equal(controls.finish('ult'), false);
  controls.begin('ult');
  controls.reset();
  assert.equal(controls.finish('ult'), false);
  assert.equal(input.ultSeq, 0);
});

test('an unavailable attempt does not cancel targeting for another ready ability', () => {
  const input = neutralInput(),
    controls = createAbilityInput(input);
  controls.sync(player(), 1000, true);
  controls.begin('skill');
  assert.equal(controls.begin('ult'), false);
  assert.equal(controls.aiming, 'skill');
  assert.equal(controls.finish('ult'), false);
  assert.equal(controls.aiming, 'skill');
  assert.equal(controls.finish('skill'), true);
  assert.equal(input.skillSeq, 1);
  assert.equal(input.ultSeq, 0);
});
