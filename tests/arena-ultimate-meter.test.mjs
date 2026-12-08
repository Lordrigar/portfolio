import assert from 'node:assert/strict';
import test from 'node:test';
import { ultimateMeterState } from '../src/games/karczmageddon/client/hud/ultimate-meter.mjs';
import { FIGHTERS, DT } from '../src/games/karczmageddon/shared/index.ts';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';
import { hitPlayer } from '../src/games/karczmageddon/shared/combat/health.ts';
const player = (id = 'a', team = 0) => {
  const p = { id, character: 'fox', team, connected: true, ultCharge: 0 };
  FIGHTERS.fox.reset(p);
  return p;
};

test('ultimate passive pacing takes 100 seconds from empty, caps at full and excludes dead/disconnected/active actors', () => {
  const p = player(),
    dead = player('dead'),
    offline = player('offline'),
    active = player('active');
  dead.alive = false;
  offline.connected = false;
  active.ultimateUntil = 1_000_000;
  const world = { players: [p, dead, offline, active] };
  for (let tick = 1; tick <= 99 * 30; tick++) stepCombat(world, DT, 1000 + (tick * 1000) / 30);
  assert.ok(Math.abs(p.ultCharge - 990) < 1e-8);
  assert.ok(p.ultCharge < 1000);
  for (let tick = 99 * 30 + 1; tick <= 101 * 30; tick++)
    stepCombat(world, DT, 1000 + (tick * 1000) / 30);
  assert.equal(p.ultCharge, 1000);
  assert.equal(dead.ultCharge, 0);
  assert.equal(offline.ultCharge, 0);
  assert.equal(active.ultCharge, 0);
});
test('slower damage charge rewards actual enemy HP damage, not shields, overkill, friendly fire or ultimate damage', () => {
  const owner = player(),
    enemy = player('enemy', 1),
    friend = player('friend');
  const world = { players: [owner, enemy, friend] };
  enemy.shield = 20;
  hitPlayer(world, enemy, 30, owner.id, 1000);
  assert.equal(owner.ultCharge, 10);
  assert.equal(enemy.hp, 90);
  enemy.hp = 5;
  hitPlayer(world, enemy, 50, owner.id, 1100);
  assert.equal(owner.ultCharge, 15);
  hitPlayer(world, friend, 20, owner.id, 1200);
  assert.equal(owner.ultCharge, 15);
  enemy.alive = true;
  enemy.hp = 100;
  hitPlayer(world, enemy, 20, owner.id, 1300, true);
  assert.equal(owner.ultCharge, 15);
  owner.ultimateUntil = 2000;
  hitPlayer(world, enemy, 20, owner.id, 1400);
  assert.equal(owner.ultCharge, 15);
});
test('ultimate display states derive only from authoritative charge and server time', () => {
  const snapshot = { ultCharge: 250, ultCost: 1000, ultimateUntil: 0 };
  assert.deepEqual(ultimateMeterState(snapshot, 1000), ultimateMeterState(snapshot, 1_000_000));
  assert.equal(ultimateMeterState(snapshot, 1000).label, '250 / 1000');
  assert.equal(ultimateMeterState({ ...snapshot, ultCharge: 1000 }, 1000).phase, 'ready');
  assert.equal(ultimateMeterState({ ...snapshot, ultCharge: 1000 }, 1000).label, 'READY');
  const active = ultimateMeterState({ ultCharge: 0, ultimateUntil: 3500 }, 1000);
  assert.equal(active.phase, 'active');
  assert.equal(active.label, 'ACTIVE · 3s');
  assert.equal(active.percent, 0);
  assert.equal(ultimateMeterState({ ultCharge: 0, ultimateUntil: 3500 }, 3500).phase, 'charging');
  for (const value of [undefined, NaN, -50])
    assert.equal(ultimateMeterState({ ultCharge: value }, 0).percent, 0);
  assert.equal(ultimateMeterState({ ultCharge: 2000 }, 0).percent, 100);
});
