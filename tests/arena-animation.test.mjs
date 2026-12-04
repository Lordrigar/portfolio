import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createAnimationController } from '../src/games/karczmageddon/client/animation.mjs';
import { prepareWeaponAnimations } from '../src/games/karczmageddon/weapon-poses.mjs';
for (const id of ['fox', 'krecik', 'janosik', 'gypsy-king']) test(`${id} animations survive repeated attacks, knockouts and StrictMode restarts`, async () => {
  const bytes = await readFile(new URL(`../public/games/karczmageddon/models/characters/${id}/character.glb`, import.meta.url));
  const source = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const model = clone(source.scene), controller = createAnimationController(model, prepareWeaponAnimations(source, id), id);
  const player = { alive: true, vx: 0, vz: 0, aimX: 1, aimZ: 0, attackSeq: 0 };
  for (let cycle = 0; cycle < 12; cycle++) {
    controller.stop(); player.alive = true; player.attackSeq = cycle + 1; player.vx = 4;
    for (let frame = 0; frame < 60; frame++) controller.update(player, 1 / 60);
    player.alive = false; controller.update(player, 1 / 30);
    player.alive = true; player.vx = 0; controller.update(player, 1 / 30);
    assert.equal(controller.actions.get('Idle-lower').isRunning(), true);
    model.updateMatrixWorld(true);
    model.traverse(object => { if (object.isBone) assert.ok(object.matrixWorld.elements.every(Number.isFinite)); });
  }
  // A new round reuses attack sequence 1 without recreating the controller.
  player.alive = true; player.attackSeq = 0; controller.update(player, 1 / 60);
  player.attackSeq = 1; controller.update(player, 1 / 60);
  const attack = [...controller.actions.entries()].find(([name]) => name.startsWith('Attack') && name.endsWith('-upper'))[1];
  assert.equal(attack.isRunning(), true);
  player.attackSeq = 0; controller.update(player, 1 / 60);
  player.attackSeq = 1; controller.update(player, 1 / 60);
  assert.equal(attack.isRunning(), true);
  assert.ok(attack.time < 0.04);
  controller.stop();
});
