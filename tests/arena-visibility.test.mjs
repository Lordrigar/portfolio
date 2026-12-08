import assert from 'node:assert/strict';
import test from 'node:test';
import {
  concealed,
  canSee,
  inBush,
  REVEAL,
  DAMAGE_REVEAL_MS,
} from '../src/games/karczmageddon/shared/world/visibility.mjs';
import { hitPlayer } from '../src/games/karczmageddon/shared/combat/health.ts';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';
import { beginMatch } from '../src/games/karczmageddon/shared/match/rounds.mjs';
import { cameraFrame, screenToWorld } from '../src/games/karczmageddon/client/scene/camera-rig.mjs';
import { OrthographicCamera, Vector3 } from 'three';
const player = (id, x, team = 0) => ({
  id,
  x,
  z: 8.2,
  team,
  character: 'fox',
  alive: true,
  connected: true,
  hp: 100,
  maxHp: 100,
  aimX: 0,
  aimZ: -1,
  input: { attack: false },
});
test('successful attacks expose a local area including hidden allies, not an entire bush', () => {
  const actor = player('actor', 2.2),
    ally = player('ally', 3.5),
    distant = player('distant', 6.4),
    enemy = player('enemy', 0, 1);
  const world = { players: [actor, ally, distant, enemy], counter: 0 };
  assert.ok(inBush(actor) && inBush(ally) && inBush(distant));
  assert.equal(canSee(world, enemy, actor, 1000), false);
  assert.equal(canSee(world, ally, actor, 1000), true);
  stepCombat(world, 1 / 30, 1000);
  assert.equal(world.reveals.length, 0);
  actor.input.attack = true;
  stepCombat(world, 1 / 30, 1001);
  assert.equal(world.reveals.length, 1);
  assert.equal(canSee(world, enemy, actor, 1001), true);
  assert.equal(canSee(world, enemy, ally, 1001), true);
  assert.equal(canSee(world, enemy, distant, 1001), false);
  stepCombat(world, 1 / 30, 1100);
  assert.equal(world.reveals[0].expiresAt, 1001 + REVEAL.duration);
  actor.input.attack = false;
  assert.equal(concealed(world, actor, 1001 + REVEAL.duration), true);
  actor.x = 0;
  assert.equal(concealed(world, actor, 1002), false);
  beginMatch({ ...world, players: [actor, enemy] }, 2000);
});
test('reveal area stays at action location; death cannot trigger a new one; round reset clears it', () => {
  const actor = player('actor', 2.2),
    enemy = player('enemy', 0, 1),
    world = { players: [actor, enemy] };
  actor.input.attack = true;
  stepCombat(world, 1 / 30, 1000);
  actor.x = 6.4;
  assert.equal(concealed(world, actor, 1001), true);
  actor.alive = false;
  stepCombat(world, 1 / 30, 1800);
  assert.equal(world.reveals.length, 1);
  beginMatch(world, 2000);
  assert.equal(world.reveals.length, 0);
});
test('both team cameras put the player low in frame and screen-up points at the enemy end', () => {
  for (const team of [0, 1])
    for (const [width, height] of [
      [1280, 720],
      [844, 390],
      [390, 844],
    ]) {
      const p = { x: 0, z: 0 },
        frame = cameraFrame(p, team, width, height);
      const camera = new OrthographicCamera(
        -width / 2,
        width / 2,
        height / 2,
        -height / 2,
        0.1,
        100,
      );
      camera.zoom = frame.zoom;
      camera.position.set(frame.x, 24, frame.z + frame.sign * 16);
      camera.lookAt(frame.x, 0, frame.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const projected = new Vector3(p.x, 0, p.z).project(camera);
      const screenY = (1 - projected.y) / 2;
      assert.ok(screenY > 0.65 && screenY < 0.71, `${team}: ${screenY}`);
      const forward = screenToWorld(0, -1, team),
        right = screenToWorld(1, 0, team);
      assert.ok(new Vector3(forward.x, 0, forward.z).project(camera).y > projected.y);
      assert.ok(new Vector3(right.x, 0, right.z).project(camera).x > projected.x);
      const edge = cameraFrame({ x: 100, z: 100 }, team, width, height);
      assert.ok(Number.isFinite(edge.x) && Math.abs(edge.x) < 20 && Math.abs(edge.z) < 16);
      assert.notEqual(
        cameraFrame({ x: 0, z: 0 }, team, width, height).z,
        cameraFrame({ x: 0, z: 2 }, team, width, height).z,
      );
    }
});

test('bush vision is local to a living connected viewer, bounded by distance and shared patch', async () => {
  const { BUSH_VISION } = await import('../src/games/karczmageddon/shared/world/visibility.mjs');
  const { COVER } = await import('../src/games/karczmageddon/shared/world/map.mjs');
  const viewer = player('viewer', 2.2, 0),
    near = player('near', 3.9, 1),
    far = player('far', 6.4, 1),
    outside = player('outside', 0.9, 0);
  const world = { players: [viewer, near, far, outside], reveals: [] };
  assert.ok(Math.hypot(viewer.x - near.x, viewer.z - near.z) < BUSH_VISION);
  assert.equal(canSee(world, viewer, near, 1000), true);
  assert.equal(concealed(world, near, 1000), true);
  assert.equal(canSee(world, viewer, far, 1000), false);
  assert.equal(canSee(world, outside, near, 1000), false);
  assert.equal(world.reveals.length, 0, 'Proximity must not create a public reveal area');
  viewer.alive = false;
  assert.equal(canSee(world, viewer, near, 1000), false);
  viewer.alive = true;
  viewer.connected = false;
  assert.equal(canSee(world, viewer, near, 1000), false);
  viewer.connected = true;
  COVER.push({ x: 3, z: 8.2, w: 0.3, d: 3 });
  try {
    assert.equal(
      canSee(world, viewer, near, 1000),
      false,
      'Nearby vision cannot pass through cover',
    );
  } finally {
    COVER.pop();
  }
});

test('hostile damage reveals only its victim for 1.5 seconds, follows movement, refreshes and resets', () => {
  const attacker = player('attacker', 0, 1),
    victim = player('victim', 3.9),
    ally = player('ally', 5.2);
  const world = { players: [attacker, victim, ally], reveals: [] };
  victim.shield = 10;
  assert.equal(canSee(world, attacker, victim, 1000), false);
  hitPlayer(world, victim, 5, attacker.id, 1000);
  assert.equal(victim.hp, 100);
  assert.equal(victim.shield, 5);
  assert.equal(canSee(world, attacker, victim, 1000), true);
  assert.equal(canSee(world, attacker, ally, 1000), false);
  assert.equal(world.reveals.length, 0);
  victim.x = 6.4;
  assert.equal(canSee(world, attacker, victim, 1000 + DAMAGE_REVEAL_MS - 1), true);
  hitPlayer(world, victim, 6, attacker.id, 2400);
  assert.equal(victim.hp, 99);
  assert.equal(canSee(world, attacker, victim, 3899), true);
  assert.equal(canSee(world, attacker, victim, 3900), false);
  hitPlayer(world, victim, 1, attacker.id, 4000);
  beginMatch(world, 4001);
  assert.equal(victim.damageRevealUntil, 0);
  victim.x = 3.9;
  victim.z = 8.2;
  assert.equal(concealed(world, victim, 4002), true);
});
test('poison ticks refresh damage spotting; zero damage, friendly hits and airborne protection do not', () => {
  const attacker = player('attacker', 0, 1),
    victim = player('victim', 3.9),
    ally = player('ally', 5.2),
    world = { players: [attacker, victim, ally], zones: [] };
  hitPlayer(world, victim, 0, attacker.id, 1000);
  assert.equal(victim.damageRevealUntil, undefined);
  victim.leap = {};
  hitPlayer(world, victim, 10, attacker.id, 1000);
  assert.equal(victim.damageRevealUntil, undefined);
  victim.leap = null;
  hitPlayer(world, victim, 1, ally.id, 1000);
  assert.equal(victim.damageRevealUntil, undefined);
  world.zones.push({
    id: 1,
    ownerId: attacker.id,
    team: attacker.team,
    x: victim.x,
    z: victim.z,
    radius: 1.35,
    expiresAt: 1500,
  });
  stepCombat(world, 1 / 30, 1000);
  assert.ok(victim.hp < 99);
  assert.equal(victim.damageRevealUntil, 2500);
  stepCombat(world, 1 / 30, 1800);
  assert.equal(victim.damageRevealUntil, 3300, 'Lingering poison continues spotting');
  stepCombat(world, 1 / 30, 2200);
  assert.equal(victim.damageRevealUntil, 3300, 'Expired poison does not extend spotting');
  assert.equal(concealed(world, victim, 3299), false);
  assert.equal(concealed(world, victim, 3300), true);
});
