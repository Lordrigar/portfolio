import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { AnimationMixer, Euler, LoopOnce, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import {
  prepareWeaponAnimations,
  fitWeaponToGrip,
} from '../src/games/karczmageddon/assets/weapon-poses.mjs';
import { defaultProp } from '../src/games/karczmageddon/assets/asset-catalog.mjs';

async function load(file) {
  const bytes = await readFile(
    new URL(`../public/games/karczmageddon/models/${file}`, import.meta.url),
  );
  return new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
}

function sample(source, prop, clip, owner, corrected) {
  const model = clone(source.scene),
    weapon = clone(prop.scene);
  model.getObjectByName('Socket_Hand_R').add(weapon);
  if (corrected) fitWeaponToGrip(weapon, owner);
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip).setLoop(LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  let maxGripError = 0,
    nearestHeadZ = Infinity,
    minYaw = Infinity,
    maxYaw = -Infinity;
  for (let frame = 0; frame <= 60; frame++) {
    mixer.setTime((clip.duration * frame) / 60);
    model.updateMatrixWorld(true);
    const yaw = new Euler().setFromQuaternion(
      model.getObjectByName('Hand_R').getWorldQuaternion(new Quaternion()),
      'YXZ',
    ).y;
    minYaw = Math.min(minYaw, yaw);
    maxYaw = Math.max(maxYaw, yaw);
    const hand = model.getObjectByName('Socket_Hand_L').getWorldPosition(new Vector3());
    const grip = weapon.getObjectByName('Grip_Secondary').getWorldPosition(new Vector3());
    maxGripError = Math.max(maxGripError, hand.distanceTo(grip));
    weapon.traverse((object) => {
      if (!object.isMesh) return;
      const vertices = object.geometry.attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        // Actual hammer weights / axe blade vertices, above the haft in prop space.
        if (vertices.getY(i) <= 0.45) continue;
        const vertex = new Vector3()
          .fromBufferAttribute(vertices, i)
          .applyMatrix4(object.matrixWorld);
        assert.ok(
          [...vertex].every(Number.isFinite),
          `${owner}/${clip.name} has an invalid vertex`,
        );
        nearestHeadZ = Math.min(nearestHeadZ, vertex.z);
      }
    });
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(model);
  return { maxGripError, nearestHeadZ, yawSpan: maxYaw - minYaw };
}

for (const [owner, weaponFile, swings] of [
  ['krecik', 'krecik-barbell-hammer.glb', ['AttackHammer']],
  ['janosik', 'janosik-ciupaga.glb', ['AttackAxeA', 'AttackAxeB', 'AttackEcho']],
]) {
  test(`${owner}: forward swings clear the torso and both hands remain on the actual weapon`, async () => {
    const source = await load(`characters/${owner}/character.glb`);
    const prop = await load(`weapons/${owner}/${weaponFile}`);
    const originalTracks = source.animations.map((clip) =>
      clip.tracks.map((track) => [...track.values]),
    );
    const corrected = prepareWeaponAnimations(source, owner);
    assert.equal(
      prepareWeaponAnimations(source, owner),
      corrected,
      'Visibility remounts must reuse prepared IK clips',
    );
    assert.deepEqual(
      corrected.map((clip) => [clip.name, clip.duration]),
      source.animations.map((clip) => [clip.name, clip.duration]),
    );
    for (const clip of corrected) {
      if (
        clip.name === 'Knockout' ||
        clip.name === 'AttackFist' ||
        clip.name.startsWith('Unarmed')
      ) {
        assert.equal(
          clip,
          source.animations.find((item) => item.name === clip.name),
          'Unarmed/death poses should stay authored',
        );
        continue;
      }
      const result = sample(source, prop, clip, owner, true);
      assert.ok(
        result.maxGripError < 0.004,
        `${owner}/${clip.name}: second hand drifts ${result.maxGripError} units off the grip`,
      );
      if (swings.includes(clip.name))
        assert.ok(
          result.yawSpan > 1.8,
          `${owner}/${clip.name}: swing is too small (${result.yawSpan} radians)`,
        );
      if (clip.name === 'Idle' || swings.includes(clip.name)) {
        // Bodies and muzzles occupy roughly z<=0.3 in these assets. Check every
        // sampled weapon head vertex, not just the weapon's origin or AABB center.
        assert.ok(
          result.nearestHeadZ > 0.45,
          `${owner}/${clip.name}: weapon head enters the body/face region (${result.nearestHeadZ})`,
        );
        const original = sample(
          source,
          prop,
          source.animations.find((item) => item.name === clip.name),
          owner,
          false,
        );
        assert.ok(
          result.nearestHeadZ > original.nearestHeadZ + 0.25,
          `${owner}/${clip.name}: no meaningful clearance improvement`,
        );
      }
    }
    assert.deepEqual(
      source.animations.map((clip) => clip.tracks.map((track) => [...track.values])),
      originalTracks,
      'Original animation data was mutated',
    );
  });
}

test('correction leaves Fox/King alone and true bind poses have no held weapon', () => {
  const source = { animations: [{ name: 'Idle' }] };
  assert.equal(prepareWeaponAnimations(source, 'fox'), source.animations);
  assert.equal(prepareWeaponAnimations(source, 'gypsy-king'), source.animations);
  for (const owner of ['fox', 'krecik', 'janosik', 'gypsy-king'])
    assert.equal(defaultProp(owner, 'RestPose'), null);
  assert.equal(defaultProp('janosik', 'UnarmedRunForward'), null);
  assert.equal(defaultProp('janosik', 'AttackAxeA'), 'ciupaga');
});
