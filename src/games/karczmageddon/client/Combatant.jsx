import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { characters, assets, defaultProp } from '../asset-catalog.mjs';
import { fitWeaponToGrip, prepareWeaponAnimations } from '../weapon-poses.mjs';
import { createAnimationController } from './animation.mjs';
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
    const clips = prepareWeaponAnimations(source, characterId);
    return { model, controller: createAnimationController(model, clips, characterId) };
  }, [source, propSource, characterId]);
  useEffect(() => () => prepared.controller.stop(), [prepared]);
  const target = useMemo(() => new Vector3(), []);
  const health = useRef(), concealedMarker = useRef();
  useFrame((_, delta) => {
    const p = entityRef?.current;
    if (!p || !actor.current) return;
    target.set(p.x, 0.06, p.z);
    actor.current.position.lerp(target, 1 - Math.exp(-delta * 25));
    const angle = Math.atan2(p.aimX, p.aimZ);
    const difference = Math.atan2(Math.sin(angle - actor.current.rotation.y), Math.cos(angle - actor.current.rotation.y));
    actor.current.rotation.y += difference * Math.min(1, delta * 24);
    if (concealedMarker.current) concealedMarker.current.visible = Boolean(p.concealed);
    if (health.current) health.current.scale.x = Math.max(0.001, p.hp / p.maxHp);
    prepared.controller.update(p, delta);
  });
  const initial = entityRef.current;
  return <group ref={actor} position={[initial.x, 0.06, initial.z]}>
    <mesh ref={concealedMarker} visible={false} position={[0, 2.4, 0]}><octahedronGeometry args={[0.16]} /><meshBasicMaterial color="#b4f589" /></mesh>
    <group scale={0.9}><primitive object={prepared.model} dispose={null} /></group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}><ringGeometry args={[0.5, 0.62, 24]} /><meshBasicMaterial color={TEAM_COLORS[team]} /></mesh>
    {local && <mesh position={[0, 0.03, 1.05]}><boxGeometry args={[0.06, 0.025, 0.65]} /><meshBasicMaterial color="#fff5c9" /></mesh>}
    <group position={[0, 2.04, 0]} rotation={[0, -Math.atan2(initial.aimX, initial.aimZ), 0]}>
      <mesh position={[0, 0, 0]}><boxGeometry args={[1.06, 0.12, 0.06]} /><meshBasicMaterial color="#293c42" /></mesh>
      <mesh ref={health} position={[0, 0, 0.035]}><boxGeometry args={[1, 0.08, 0.03]} /><meshBasicMaterial color={TEAM_COLORS[team]} /></mesh>
    </group>
  </group>;
}
