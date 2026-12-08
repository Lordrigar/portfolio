import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGHTERS, DT, neutralInput } from '../src/games/karczmageddon/shared/index.ts';
import { DEFAULT_MAP } from '../src/games/karczmageddon/shared/world/map.mjs';
import { BotNavigator } from '../src/games/karczmageddon/server/bots/BotNavigator.ts';
import { ArenaBotController } from '../src/games/karczmageddon/server/bots/BotController.ts';
import { AbilityTactics } from '../src/games/karczmageddon/server/bots/AbilityTactics.ts';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';
import { movePlayer } from '../src/games/karczmageddon/shared/physics/movement.mjs';
import { canSee } from '../src/games/karczmageddon/shared/world/visibility.mjs';
const actor = (id = 'bot', character = 'fox', team = 0) => {
  const p = { id, character, team, map: DEFAULT_MAP, connected: true, bot: true, ultCharge: 0 };
  FIGHTERS[character].reset(p);
  return p;
};
const room = (...players) => ({ players, map: DEFAULT_MAP, phase: 'playing', counter: 0 });
const navigator = new BotNavigator(DEFAULT_MAP);
test('radius-aware navigation routes around the central well and recovers from wall edges', () => {
  const from = DEFAULT_MAP.spawns[0],
    to = DEFAULT_MAP.spawns[1];
  assert.equal(navigator.clear(from, to), false);
  const route = navigator.route(from, to);
  assert.ok(route.length > 2);
  let previous = from;
  for (const node of route) {
    assert.ok(navigator.clear(previous, node));
    previous = node;
  }
  assert.ok(navigator.route({ x: 1.67, z: 0 }, { x: 0, z: -5 }).length > 0);
  const bounded = navigator.destination({ x: 1000, z: 1000 });
  assert.ok(bounded.x < 20 && bounded.z < 16);
});
test('bot controllers produce intents only; shared movement and combat resolve their commands', () => {
  const p = actor('bot', 'krecik'),
    enemy = actor('human', 'fox', 1),
    w = room(p, enemy),
    brain = new ArenaBotController(navigator);
  Object.assign(p, { x: -5, z: -6.5 });
  Object.assign(enemy, { x: -3.5, z: -6.5 });
  p.input = brain.input(w, p, 1000);
  assert.equal(p.hp, 145);
  assert.equal(enemy.hp, 100);
  assert.equal(p.input.attack, false);
  assert.equal(p.input.fireSeq, 1);
  stepCombat(w, DT, 1000);
  assert.equal(enemy.hp, 75);
  assert.equal(p.attackSeq, 1);
  p.input = brain.input(w, p, 1033);
  stepCombat(w, DT, 1033);
  assert.equal(p.attackSeq, 1);
});
test('bots cannot target or follow hidden enemy coordinates; reveal and nearby bush vision use existing rules', () => {
  const p = actor(),
    enemy = actor('enemy', 'krecik', 1),
    w = room(p, enemy);
  Object.assign(p, { x: -8, z: -10 });
  Object.assign(enemy, { x: 4.2, z: 8.2 });
  assert.equal(canSee(w, p, enemy, 1000), false);
  const first = new ArenaBotController(navigator).input(w, p, 1000);
  Object.assign(enemy, { x: -10, z: -1.5 });
  assert.equal(canSee(w, p, enemy, 1000), false);
  const other = new ArenaBotController(navigator).input(w, p, 1000);
  assert.deepEqual(first, other);
  enemy.damageRevealUntil = 2000;
  assert.equal(canSee(w, p, enemy, 1000), true);
  const visible = new ArenaBotController(navigator).input(w, p, 1000);
  assert.notDeepEqual(visible, first);
});
test('dead, stunned and non-playing bots never act; healed allies and per-character ultimate costs share ability rules', () => {
  const p = actor(),
    ally = actor('friend', 'krecik'),
    enemy = actor('enemy', 'janosik', 1),
    w = room(p, ally, enemy);
  Object.assign(p, { x: -5, z: -6.5 });
  Object.assign(ally, { x: -4, z: -6.5, hp: 40 });
  Object.assign(enemy, { x: -1, z: -6.5 });
  const brain = new ArenaBotController(navigator);
  p.input = brain.input(w, p, 1000);
  assert.equal(p.input.skillSeq, 1);
  stepCombat(w, 0.2, 1000);
  assert.equal(ally.hp, 70);
  for (const [phase, override] of [
    ['lobby', {}],
    ['countdown', {}],
    ['results', {}],
    ['playing', { alive: false }],
    ['playing', { stunUntil: 2000 }],
  ]) {
    const bot = Object.assign(actor(), override);
    assert.deepEqual(
      new ArenaBotController(navigator).input({ ...room(bot), phase }, bot, 1000),
      neutralInput(),
    );
  }
  const j = actor('j', 'janosik');
  Object.assign(j, { x: -5, z: -6.5, ultCharge: 799 });
  const tactics = new AbilityTactics();
  assert.notEqual(tactics.choose(j, room(j, enemy), enemy, 1000)?.slot, 'ult');
  j.ultCharge = 800;
  assert.equal(tactics.choose(j, room(j, enemy), enemy, 1000)?.slot, 'ult');
});
test('bots navigate from spawn toward opponents instead of sticking on the central obstacle', () => {
  const p = actor('bot', 'krecik'),
    e = actor('enemy', 'fox', 1),
    w = room(p, e),
    brain = new ArenaBotController(navigator);
  let closest = Infinity;
  for (let tick = 0; tick < 600; tick++) {
    const now = 1000 + tick * 1000 * DT;
    p.input = brain.input(w, p, now);
    movePlayer(p, p.input, DT, now);
    stepCombat(w, DT, now);
    closest = Math.min(closest, Math.hypot(p.x - e.x, p.z - e.z));
    if (!e.alive) break;
  }
  assert.ok(closest < 3);
  assert.ok(e.hp < e.maxHp);
});
