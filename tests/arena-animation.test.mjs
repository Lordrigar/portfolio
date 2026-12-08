import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createAnimationController } from '../src/games/karczmageddon/client/actors/animation.mjs';
import { prepareWeaponAnimations } from '../src/games/karczmageddon/assets/weapon-poses.mjs';
for (const id of ['fox', 'krecik', 'janosik', 'gypsy-king'])
  test(`${id} animations survive repeated attacks, knockouts and StrictMode restarts`, async () => {
    const bytes = await readFile(
      new URL(
        `../public/games/karczmageddon/models/characters/${id}/character.glb`,
        import.meta.url,
      ),
    );
    const source = await new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    );
    const model = clone(source.scene),
      controller = createAnimationController(model, prepareWeaponAnimations(source, id), id);
    const player = { alive: true, vx: 0, vz: 0, aimX: 1, aimZ: 0, attackSeq: 0 };
    for (let cycle = 0; cycle < 12; cycle++) {
      controller.stop();
      player.alive = true;
      player.attackSeq = cycle + 1;
      player.vx = 4;
      for (let frame = 0; frame < 60; frame++) controller.update(player, 1 / 60);
      player.alive = false;
      controller.update(player, 1 / 30);
      player.alive = true;
      player.vx = 0;
      controller.update(player, 1 / 30);
      assert.equal(controller.actions.get('Idle-lower').isRunning(), true);
      model.updateMatrixWorld(true);
      model.traverse((object) => {
        if (object.isBone) assert.ok(object.matrixWorld.elements.every(Number.isFinite));
      });
    }
    // A new round reuses attack sequence 1 without recreating the controller.
    player.alive = true;
    player.attackSeq = 0;
    controller.update(player, 1 / 60);
    player.attackSeq = 1;
    controller.update(player, 1 / 60);
    const attack = [...controller.actions.entries()].find(
      ([name]) => name.startsWith('Attack') && name.endsWith('-upper'),
    )[1];
    assert.equal(attack.isRunning(), true);
    player.attackSeq = 0;
    controller.update(player, 1 / 60);
    player.attackSeq = 1;
    controller.update(player, 1 / 60);
    assert.equal(attack.isRunning(), true);
    assert.ok(attack.time < 0.04);
    // Check real bone poses, including the second attack after returning to idle.
    for (let repetition = 0; repetition < 3; repetition++) {
      player.attackSeq = 0;
      player.actionSeq = 0;
      player.vx = 0;
      controller.update(player, 1 / 60);
      for (let i = 0; i < 60; i++) controller.update(player, 1 / 60);
      const arm = model.getObjectByName('UpperArm_R'),
        idle = arm.quaternion.clone();
      player.attackSeq = 1;
      let angle = 0;
      for (let i = 0; i < 18; i++) {
        controller.update(player, 1 / 60);
        angle = Math.max(angle, idle.angleTo(arm.quaternion));
      }
      assert.ok(
        angle > 0.15,
        `${id} attack ${repetition} must visibly change the arm pose: ${angle}`,
      );
    }
    for (const name of {
      fox: ['SkillToast', 'UltimateDrink'],
      krecik: [
        'ChargeStart',
        'ChargeLoop',
        'ChargeStopStomp',
        'UltimateTakeoff',
        'UltimateAir',
        'UltimateLand',
      ],
      janosik: ['SkillThrow', 'AttackFist', 'UltimateActivate', 'AttackEcho'],
      'gypsy-king': ['SkillMistStart', 'UltimateWindup', 'UltimateLecture'],
    }[id]) {
      player.actionSeq = (player.actionSeq ?? 0) + 1;
      player.actionName = name;
      controller.update(player, 1 / 60);
      assert.equal(controller.clipName, name);
      for (let i = 0; i < 50; i++) controller.update(player, 1 / 60);
    }
    controller.stop();
  });

for (const id of ['krecik', 'janosik'])
  test(`${id} blends attack recovery and preserves the running leg phase`, async () => {
    const bytes = await readFile(
      new URL(
        `../public/games/karczmageddon/models/characters/${id}/character.glb`,
        import.meta.url,
      ),
    );
    const source = await new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    );
    const model = clone(source.scene),
      controller = createAnimationController(model, prepareWeaponAnimations(source, id), id);
    const p = { alive: true, vx: 4, vz: 0, aimX: 1, aimZ: 0, attackSeq: 0 };
    for (let i = 0; i < 17; i++) controller.update(p, 1 / 60);
    const run = controller.actions.get('RunForward-lower'),
      before = run.time,
      duration = run.getClip().duration;
    p.attackSeq = 1;
    for (let i = 0; i < 66; i++) {
      controller.update(p, 1 / 60);
      assert.ok(
        Math.abs(run.time - ((before + (i + 1) / 60) % duration)) < 1e-5,
        'attack/recovery must not restart the running cycle',
      );
    }
    p.vx = 0;
    controller.update(p, 1 / 60);
    for (let i = 0; i < 20; i++) controller.update(p, 1 / 60);
    p.attackSeq = 2;
    const arm = model.getObjectByName('UpperArm_R'),
      pelvis = model.getObjectByName('Pelvis');
    let previousArm = arm.quaternion.clone(),
      previousY = pelvis.position.y,
      maxAngle = 0,
      maxY = 0;
    const attackDuration = controller.actions
      .get(`${id === 'krecik' ? 'AttackHammer' : 'AttackAxeA'}-upper`)
      .getClip().duration;
    for (let i = 0; i < 80; i++) {
      controller.update(p, 1 / 60);
      const time = (i + 1) / 60;
      if (time >= attackDuration - 0.14 && time <= attackDuration + 0.2) {
        maxAngle = Math.max(maxAngle, previousArm.angleTo(arm.quaternion));
        maxY = Math.max(maxY, Math.abs(pelvis.position.y - previousY));
      }
      previousArm.copy(arm.quaternion);
      previousY = pelvis.position.y;
    }
    assert.ok(maxAngle < 0.35, `recovery arm snap: ${maxAngle}`);
    assert.ok(maxY < 0.06, `recovery body snap: ${maxY}`);
    controller.stop();
  });
