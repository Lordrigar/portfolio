import {
  AnimationMixer,
  Euler,
  LoopOnce,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
} from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// Model-space metres. The new primary grip sits lower on the existing haft,
// keeping its butt out of the torso without changing either mesh.
export const weaponGrip = {
  krecik: { attachmentY: 0.12, spacing: 0.18, forward: 0.36, height: -0.1 },
  janosik: { attachmentY: 0.12, spacing: 0.2, forward: 0.4, height: -0.12 },
};
const armNames = ['UpperArm_R', 'Forearm_R', 'Hand_R', 'UpperArm_L', 'Forearm_L', 'Hand_L'];
const rad = Math.PI / 180;
// Hidden actors remount when spotted. Reuse their immutable prepared clips rather
// than rebaking both-hand IK on every visibility transition.
const preparedCache = new WeakMap();
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const swingSweep = (t) =>
  interpolate(
    [
      [0, 0],
      [0.22, -1],
      [0.32, -1],
      [0.52, 1],
      [0.62, 1],
      [1, 0],
    ],
    t,
  );
const swings = new Set(['AttackHammer', 'AttackAxeA', 'AttackAxeB', 'AttackEcho']);
const excluded = (name) =>
  name === 'Knockout' || name === 'AttackFist' || name.startsWith('Unarmed');

function interpolate(keys, t) {
  const i = keys.findIndex((key) => key[0] >= t);
  if (i <= 0) return keys[Math.max(i, 0)][1];
  const [a, x] = keys[i - 1],
    [b, y] = keys[i];
  return mix(x, y, smooth((t - a) / (b - a)));
}

function weaponPose(name, t) {
  let yaw = 0,
    pitch = 45,
    roll = -12,
    x = 0,
    y = 0,
    z = 0;
  if (swings.has(name) || name === 'SkillThrow') {
    const side = name === 'AttackAxeB' ? -1 : 1;
    const sweep =
      (swings.has(name)
        ? swingSweep(t)
        : interpolate(
            [
              [0, 0],
              [0.24, -1],
              [0.64, 1],
              [1, 0],
            ],
            t,
          )) * side;
    const bigSwing = swings.has(name);
    yaw = (bigSwing ? (name === 'AttackHammer' ? 56 : 60) : 26) * sweep;
    pitch = 45 + (bigSwing ? 30 : 12) * Math.sin(Math.PI * t);
    roll = -12 + (bigSwing ? 32 : 15) * sweep;
    x = (bigSwing ? 0.1 : 0.025) * sweep;
    z = (bigSwing ? 0.1 : 0.025) * Math.sin(Math.PI * t);
  } else if (name.startsWith('Charge')) {
    pitch = 62;
    roll = -8;
    y = -0.03;
  } else if (name.startsWith('Ultimate')) {
    // Wind up in front of the shoulders, never behind the head. Runtime supplies
    // the leap arc; this only poses the arms/weapon.
    const lift =
      name === 'UltimateAir'
        ? 1
        : name === 'UltimateTakeoff'
          ? smooth(t)
          : name === 'UltimateLand'
            ? 1 - smooth(t)
            : Math.sin(Math.PI * t);
    pitch = 45 + 22 * lift;
    y = 0.04 * lift;
  }
  return {
    rotation: new Quaternion().setFromEuler(new Euler(pitch * rad, yaw * rad, roll * rad, 'YXZ')),
    offset: new Vector3(x, y, z),
  };
}

function armRig(model, side) {
  const upper = model.getObjectByName(`UpperArm_${side}`);
  const forearm = model.getObjectByName(`Forearm_${side}`);
  const hand = model.getObjectByName(`Hand_${side}`);
  const socket = model.getObjectByName(`Socket_Hand_${side}`);
  if (!upper || !forearm || !hand || !socket) throw Error(`Missing ${side} weapon arm or socket`);
  return {
    upper,
    forearm,
    hand,
    socket,
    upperVector: forearm.position.clone(),
    lowerVector: hand.position.clone(),
    reach: forearm.position.length() + hand.position.length() - 0.003,
    pole: new Vector3(side === 'L' ? 1 : -1, -0.6, 0.1),
  };
}

function setWorldQuaternion(bone, rotation) {
  const parentRotation = bone.parent.getWorldQuaternion(new Quaternion());
  bone.quaternion.copy(parentRotation.invert().multiply(rotation));
  bone.updateWorldMatrix(false, true);
}

function solveArm(arm, target, rotation) {
  const start = arm.upper.getWorldPosition(new Vector3());
  const direction = target.clone().sub(start);
  const length = direction.length();
  direction.normalize();
  const a = arm.upperVector.length(),
    b = arm.lowerVector.length();
  const d = Math.min(a + b - 1e-6, Math.max(Math.abs(a - b) + 1e-6, length));
  const along = (a * a - b * b + d * d) / (2 * d);
  const pole = arm.pole.clone().addScaledVector(direction, -arm.pole.dot(direction)).normalize();
  const elbow = start
    .clone()
    .addScaledVector(direction, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
  setWorldQuaternion(
    arm.upper,
    new Quaternion().setFromUnitVectors(
      arm.upperVector.clone().normalize(),
      elbow.sub(start).normalize(),
    ),
  );
  const actualElbow = arm.forearm.getWorldPosition(new Vector3());
  setWorldQuaternion(
    arm.forearm,
    new Quaternion().setFromUnitVectors(
      arm.lowerVector.clone().normalize(),
      target.clone().sub(actualElbow).normalize(),
    ),
  );
  setWorldQuaternion(arm.hand, rotation.clone().multiply(arm.socket.quaternion.clone().invert()));
}

function projectIntoReach(point, center, reach) {
  const delta = point.clone().sub(center);
  if (delta.lengthSq() > reach * reach) point.copy(center).add(delta.setLength(reach));
}

/** Prepare reusable clips; imported GLBs, meshes and original tracks stay untouched. */
export function prepareWeaponAnimations(source, owner) {
  const config = weaponGrip[owner];
  if (!config) return source.animations;
  const cached = preparedCache.get(source)?.get(owner);
  if (cached) return cached;
  const model = clone(source.scene);
  const right = armRig(model, 'R'),
    left = armRig(model, 'L');
  const chest = model.getObjectByName('Chest');
  const spine = model.getObjectByName('Spine');
  const mixer = new AnimationMixer(model);
  const originals = new Map(armNames.map((name) => [name, model.getObjectByName(name)]));
  const clips = source.animations.map((original) => {
    if (excluded(original.name)) return original;
    mixer.stopAllAction();
    model.traverse((object) => {
      if (object.isSkinnedMesh) object.skeleton.pose();
    });
    const action = mixer.clipAction(original).reset().setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    const count = Math.ceil(original.duration * (swings.has(original.name) ? 90 : 30));
    const times = Array.from({ length: count + 1 }, (_, i) => (original.duration * i) / count);
    const values = new Map([...armNames, 'Spine'].map((name) => [name, []]));
    const modifiesSpine = swings.has(original.name) || original.name === 'SkillThrow';
    for (const time of times) {
      mixer.setTime(time);
      if (modifiesSpine) {
        const side = original.name === 'AttackAxeB' ? -1 : 1;
        const t = time / original.duration;
        const sweep =
          (swings.has(original.name)
            ? swingSweep(t)
            : interpolate(
                [
                  [0, 0],
                  [0.24, -1],
                  [0.64, 1],
                  [1, 0],
                ],
                t,
              )) * side;
        spine.quaternion.setFromEuler(
          new Euler(
            5 * Math.sin((Math.PI * time) / original.duration) * rad,
            sweep * (swings.has(original.name) ? 23 : 9) * rad,
            0,
            'YXZ',
          ),
        );
      }
      model.updateMatrixWorld(true);
      const pose = weaponPose(original.name, time / original.duration);
      const chestPosition = chest.getWorldPosition(new Vector3());
      const primary = new Vector3(
        owner === 'krecik' ? 0.01 : 0,
        chestPosition.y + config.height,
        chestPosition.z + config.forward,
      ).add(pose.offset);
      const secondaryOffset = new Vector3(0, config.spacing, 0).applyQuaternion(pose.rotation);
      const rightCenter = right.upper.getWorldPosition(new Vector3());
      const leftCenter = left.upper.getWorldPosition(new Vector3()).sub(secondaryOffset);
      // Project the whole two-hand grip into both reachable spheres instead of
      // clamping each wrist independently and leaving a gap at the second hand.
      for (let i = 0; i < 32; i++) {
        projectIntoReach(primary, rightCenter, right.reach);
        projectIntoReach(primary, leftCenter, left.reach);
      }
      solveArm(right, primary, pose.rotation);
      solveArm(left, primary.clone().add(secondaryOffset), pose.rotation);
      for (const [name, bone] of originals) values.get(name).push(...bone.quaternion.toArray());
      values.get('Spine').push(...spine.quaternion.toArray());
    }
    mixer.stopAllAction();
    const replaced = new Set(armNames.map((name) => `${name}.quaternion`));
    if (modifiesSpine) replaced.add('Spine.quaternion');
    const result = original.clone();
    result.tracks = original.tracks
      .filter((track) => !replaced.has(track.name))
      .map((track) => track.clone());
    for (const name of [...armNames, ...(modifiesSpine ? ['Spine'] : [])]) {
      result.tracks.push(
        new QuaternionKeyframeTrack(`${name}.quaternion`, times, values.get(name)),
      );
    }
    return result;
  });
  mixer.stopAllAction();
  mixer.uncacheRoot(model);
  if (!preparedCache.has(source)) preparedCache.set(source, new Map());
  preparedCache.get(source).set(owner, clips);
  return clips;
}

export function fitWeaponToGrip(weapon, owner) {
  const config = weaponGrip[owner];
  if (!config) return;
  weapon.position.set(0, config.attachmentY, 0);
  const secondary = weapon.getObjectByName('Grip_Secondary');
  if (secondary) secondary.position.y = config.spacing - config.attachmentY;
}
