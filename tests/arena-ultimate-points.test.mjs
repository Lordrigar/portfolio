import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGHTERS } from '../src/games/karczmageddon/shared/index.ts';
import { ConfiguredCharacter } from '../src/games/karczmageddon/shared/characters/ConfiguredCharacter.ts';
import { ultimateEconomy } from '../src/games/karczmageddon/shared/characters/ultimate-config.ts';
import { awardUltimatePoints } from '../src/games/karczmageddon/shared/combat/ultimate-points.ts';
import { hitPlayer } from '../src/games/karczmageddon/shared/combat/health.ts';
import { healArea } from '../src/games/karczmageddon/shared/abilities/effects.ts';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';
import { abilityReady } from '../src/games/karczmageddon/client/input/ability-input.mjs';
import { ultimateMeterState } from '../src/games/karczmageddon/client/hud/ultimate-meter.mjs';
const actor = (id, character = 'fox', team = 0) => {
  const p = { id, character, team, connected: true, ultCharge: 0 };
  FIGHTERS[character].reset(p);
  Object.assign(p, { x: -4, z: -6.5 });
  return p;
};
test('per-character cost and partial reward overrides work without changing shared defaults', () => {
  FIGHTERS.prototype = new ConfiguredCharacter({
    ...FIGHTERS.fox,
    id: 'prototype',
    ultimate: { cost: 800, passivePerSecond: 0, rewards: { damageDealt: 2 } },
  });
  try {
    const p = actor('p', 'prototype');
    awardUltimatePoints(p, 'damageDealt', 100, 1000);
    awardUltimatePoints(p, 'healingDone', 20, 1000);
    awardUltimatePoints(p, 'damageBlocked', 20, 1000);
    awardUltimatePoints(p, 'passive', 100, 1000);
    assert.equal(p.ultCharge, 240);
    assert.equal(ultimateMeterState(p, 1000).percent, 30);
    assert.equal(FIGHTERS.fox.ultimate.cost, 1000);
    assert.equal(FIGHTERS.fox.ultimate.rewards.damageDealt, 1);
    awardUltimatePoints(p, 'damageDealt', 1000, 1000);
    assert.equal(p.ultCharge, 800);
  } finally {
    delete FIGHTERS.prototype;
  }
  for (const options of [
    { cost: 0 },
    { cost: NaN },
    { passivePerSecond: -1 },
    { rewards: { healingDone: Infinity } },
  ])
    assert.throws(() => ultimateEconomy(options), /Invalid ultimate/);
});
test('healing credits the caster for actual allied/self restoration, including projectile ownership, without overheal or revival', () => {
  const caster = actor('caster'),
    ally = actor('ally', 'krecik'),
    enemy = actor('enemy', 'janosik', 1),
    dead = actor('dead');
  const world = { players: [caster, ally, enemy, dead], counter: 0 };
  caster.hp -= 10;
  ally.hp -= 5;
  enemy.hp -= 40;
  dead.hp = 0;
  dead.alive = false;
  healArea(world, caster, { ownerId: caster.id, team: caster.team }, 1000, {
    heal: 30,
    healRadius: 2,
  });
  assert.equal(caster.ultCharge, 22.5);
  assert.equal(ally.ultCharge, 0);
  assert.equal(enemy.hp, enemy.maxHp - 40);
  assert.equal(dead.hp, 0);
  healArea(world, caster, caster, 1100, { heal: 30, healRadius: 2 });
  assert.equal(caster.ultCharge, 22.5);
});
test('blocked points belong to the defender for real shield/reduction prevention, exclude overkill and friendly/environment damage', () => {
  const attacker = actor('a', 'fox', 1),
    tank = actor('tank', 'krecik');
  const world = { players: [attacker, tank] };
  tank.charge = {};
  tank.shield = 10;
  const incoming = 40,
    afterReduction = incoming * (1 - FIGHTERS.krecik.abilities.skill.params.reduction);
  hitPlayer(world, tank, incoming, attacker.id, 1000);
  assert.equal(attacker.ultCharge, afterReduction - 10);
  assert.equal(tank.ultCharge, (incoming - afterReduction + 10) * 0.5);
  tank.hp = 1;
  tank.shield = 0;
  tank.ultCharge = 0;
  hitPlayer(world, tank, 1000, attacker.id, 1100);
  assert.equal(tank.ultCharge, 0);
  tank.alive = true;
  tank.hp = tank.maxHp;
  tank.shield = 20;
  hitPlayer(world, tank, 10, 'environment', 1200);
  hitPlayer(world, tank, 10, tank.id, 1300);
  assert.equal(tank.ultCharge, 0);
});
test('Janosik spends exactly his 800-point cost; rejected commands never cast, client readiness agrees', () => {
  const p = actor('j', 'janosik'),
    world = { players: [p], counter: 0 };
  assert.equal(p.ultCost, 800);
  p.ultCharge = 799;
  assert.equal(abilityReady(p, 'ult', 1000), false);
  p.input.ultSeq = 1;
  stepCombat(world, 0, 1000);
  assert.equal(p.ultCharge, 799);
  p.ultCharge = 800;
  assert.equal(abilityReady(p, 'ult', 1001), true);
  p.input.ultSeq = 2;
  stepCombat(world, 0, 1001);
  assert.equal(p.echoSwings, 3);
  assert.equal(p.ultCharge, 0);
  stepCombat(world, 0, 1002);
  assert.equal(p.ultCharge, 0);
});
test('all reward types stop for dead, disconnected or actively empowered actors', () => {
  for (const override of [{ alive: false }, { connected: false }, { ultimateUntil: 2000 }]) {
    const p = Object.assign(actor('p'), override);
    for (const event of ['damageDealt', 'healingDone', 'damageBlocked', 'passive'])
      awardUltimatePoints(p, event, 100, 1000);
    assert.equal(p.ultCharge, 0);
  }
});
