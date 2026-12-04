import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { AnimationClip, AnimationMixer, LoopOnce, LoopRepeat, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { characters, assets, defaultProp } from '../asset-catalog.mjs';
import { fitWeaponToGrip, prepareWeaponAnimations } from '../weapon-poses.mjs';
import { TEAM_COLORS } from './Arena.jsx';

export default function Combatant({ characterId, entityRef, team = 0, local = false }) {
  const character = characters.find(item => item.id === characterId);
  const propId = defaultProp(characterId, 'Idle');
  const [source, propSource] = useLoader(GLTFLoader, [character.url, assets.find(item => item.id === propId).url]);
  const actor = useRef();
  const prepared = useMemo(() => {
    const model = clone(source.scene), weapon = propSource.scene.clone(true);
    model.traverse(object => { if (object.isMesh) { object.castShadow = true; object.frustumCulled = false; } });
    fitWeaponToGrip(weapon, characterId); model.getObjectByName('Socket_Hand_R')?.add(weapon);
    const mixer = new AnimationMixer(model);
    const clips = prepareWeaponAnimations(source, characterId);
    const lower = /^(Root|Pelvis|Thigh|Shin|Foot)/;
    const actions = new Map();
    for (const clip of clips) {
      for (const layer of ['lower', 'upper']) {
        const part = new AnimationClip(`${clip.name}-${layer}`, clip.duration, clip.tracks.filter(track => lower.test(track.name) === (layer === 'lower')));
        actions.set(`${clip.name}-${layer}`, mixer.clipAction(part));
      }
      actions.set(clip.name, mixer.clipAction(clip));
    }
    return { model, mixer, actions, weapon, motion: '', attack: null, attackSeq: 0, dead: false };
  }, [source, propSource, characterId]);
  useEffect(() => () => { prepared.mixer.stopAllAction(); prepared.mixer.uncacheRoot(prepared.model); }, [prepared]);
  const target = useMemo(() => new Vector3(), []);
  const health = useRef();
  useFrame((_, delta) => {
    const p = entityRef.current;
    if (!p || !actor.current) return;
    target.set(p.x, 0.06, p.z);
    actor.current.position.lerp(target, 1 - Math.exp(-delta * 25));
    const angle = Math.atan2(p.aimX, p.aimZ);
    const difference = Math.atan2(Math.sin(angle - actor.current.rotation.y), Math.cos(angle - actor.current.rotation.y));
    actor.current.rotation.y += difference * Math.min(1, delta * 24);
    if (health.current) health.current.scale.x = Math.max(0.001, p.hp / p.maxHp);
    if (!p.alive) {
      if (!prepared.dead) { prepared.mixer.stopAllAction(); const death = prepared.actions.get('Knockout'); death.setLoop(LoopOnce, 1); death.clampWhenFinished = true; death.reset().play(); prepared.dead = true; prepared.motion = ''; prepared.attack = null; }
    } else {
      if (prepared.dead) { prepared.mixer.stopAllAction(); prepared.dead = false; }
      const speed = Math.hypot(p.vx ?? 0, p.vz ?? 0);
      const dot = (p.vx ?? 0) * p.aimX + (p.vz ?? 0) * p.aimZ;
      const cross = (p.vx ?? 0) * p.aimZ - (p.vz ?? 0) * p.aimX;
      const motion = speed < 0.15 ? 'Idle' : Math.abs(dot) > speed * 0.6 ? (dot > 0 ? 'RunForward' : 'RunBackward') : cross > 0 ? 'StrafeLeft' : 'StrafeRight';
      if (motion !== prepared.motion) {
        for (const layer of ['lower', 'upper']) {
          if (prepared.motion) prepared.actions.get(`${prepared.motion}-${layer}`)?.fadeOut(0.1);
          if (layer === 'upper' && prepared.attack) continue;
          prepared.actions.get(`${motion}-${layer}`)?.reset().setLoop(LoopRepeat, Infinity).fadeIn(0.1).play();
        }
        prepared.motion = motion;
      }
      if (p.attackSeq && p.attackSeq !== prepared.attackSeq) {
        prepared.attackSeq = p.attackSeq;
        prepared.actions.get(`${motion}-upper`)?.stop(); prepared.attack?.stop();
        const name = { fox: 'AttackBottle', krecik: 'AttackHammer', janosik: 'AttackAxeA', 'gypsy-king': 'AttackCoin' }[characterId];
        prepared.attack = prepared.actions.get(`${name}-upper`);
        prepared.attack.reset().setLoop(LoopOnce, 1).play();
      }
      if (prepared.attack && !prepared.attack.isRunning()) {
        prepared.attack.stop(); prepared.attack = null;
        prepared.actions.get(`${motion}-upper`)?.reset().setLoop(LoopRepeat, Infinity).play();
      }
    }
    prepared.mixer.update(Math.min(delta, 0.1));
  });
  const initial = entityRef.current;
  return <group ref={actor} position={[initial.x, 0.06, initial.z]}>
    <group scale={0.9}><primitive object={prepared.model} dispose={null} /></group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}><ringGeometry args={[0.5, 0.62, 24]} /><meshBasicMaterial color={TEAM_COLORS[team]} /></mesh>
    {local && <mesh position={[0, 0.03, 1.05]}><boxGeometry args={[0.06, 0.025, 0.65]} /><meshBasicMaterial color="#fff5c9" /></mesh>}
    <group position={[0, 2.04, 0]} rotation={[0, -Math.atan2(initial.aimX, initial.aimZ), 0]}>
      <mesh position={[0, 0, 0]}><boxGeometry args={[1.06, 0.12, 0.06]} /><meshBasicMaterial color="#293c42" /></mesh>
      <mesh ref={health} position={[0, 0, 0.035]}><boxGeometry args={[1, 0.08, 0.03]} /><meshBasicMaterial color={TEAM_COLORS[team]} /></mesh>
    </group>
  </group>;
}
