import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { FIGHTERS } from '../../shared/index.ts';
import { readActorState } from '../../shared/attacks/index.ts';
import { characters, assets, defaultProp } from '../../assets/asset-catalog.mjs';
import { fitWeaponToGrip, prepareWeaponAnimations } from '../../assets/weapon-poses.mjs';
import { createAnimationController } from './animation.mjs';
import { useHealthBar } from './useHealthBar.jsx';
import { TEAM_COLORS } from '../scene/Arena.jsx';

export default function Combatant({
  characterId,
  entityRef,
  team = 0,
  local = false,
  allied = local,
}) {
  const character = characters.find((item) => item.id === characterId);
  const presentation = FIGHTERS[characterId].presentation;
  const propId = defaultProp(characterId, 'Idle');
  const [source, propSource, extraSource] = useLoader(GLTFLoader, [
    character.url,
    assets.find((item) => item.id === propId).url,
    assets.find((item) => item.id === (presentation.extraProp ?? propId)).url,
  ]);
  const actor = useRef();
  const prepared = useMemo(() => {
    const model = clone(source.scene),
      weapon = propSource.scene.clone(true),
      extra = presentation.extraProp ? extraSource.scene.clone(true) : null;
    model.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.frustumCulled = false;
      }
    });
    fitWeaponToGrip(weapon, characterId);
    model.getObjectByName('Socket_Hand_R')?.add(weapon);
    if (extra) {
      fitWeaponToGrip(extra, characterId);
      model.getObjectByName('Socket_Hand_R')?.add(extra);
      extra.visible = false;
    }
    const clips = prepareWeaponAnimations(source, characterId);
    return {
      model,
      weapon,
      extra,
      controller: createAnimationController(model, clips, characterId),
    };
  }, [source, propSource, extraSource, characterId]);
  useEffect(() => () => prepared.controller.stop(), [prepared]);
  const target = useMemo(() => new Vector3(), []);
  const healthHUD = useHealthBar({ color: TEAM_COLORS[team], local, allied });
  const concealedMarker = useRef(),
    shield = useRef(),
    stun = useRef();
  useFrame((_, delta) => {
    const p = entityRef?.current;
    if (!p || !actor.current) return;
    const leapHeight = p.leap
      ? Math.sin(
          Math.min(
            1,
            Math.max(0, ((p.now ?? 0) - p.leap.startsAt) / (p.leap.endsAt - p.leap.startsAt)),
          ) * Math.PI,
        ) * 3.2
      : 0;
    target.set(p.x, 0.06 + leapHeight, p.z);
    // Local movement is already smoothed every frame, shared with the camera.
    if (local) {
      actor.current.position.x = target.x;
      actor.current.position.z = target.z;
      // Leap height still arrives with authoritative ability snapshots.
      actor.current.position.y +=
        (target.y - actor.current.position.y) * (1 - Math.exp(-delta * 25));
    } else actor.current.position.lerp(target, 1 - Math.exp(-delta * 25));
    const angle = Math.atan2(p.aimX, p.aimZ);
    const difference = Math.atan2(
      Math.sin(angle - actor.current.rotation.y),
      Math.cos(angle - actor.current.rotation.y),
    );
    actor.current.rotation.y += difference * Math.min(1, delta * 24);
    if (concealedMarker.current) concealedMarker.current.visible = Boolean(p.concealed);
    healthHUD(p, actor.current);
    prepared.controller.update(p, delta);
    const restoring = prepared.controller.clipName === presentation.extraPropAction;
    prepared.weapon.visible =
      !(presentation.hiddenWeaponState && readActorState(p, presentation.hiddenWeaponState)) &&
      !restoring;
    if (prepared.extra) prepared.extra.visible = restoring;
    if (shield.current) shield.current.visible = p.shield > 0;
    if (stun.current) {
      stun.current.visible = p.stunUntil > (p.now ?? 0);
      stun.current.rotation.y += delta * 4;
    }
    prepared.model.scale.setScalar(
      p.ultimateUntil > (p.now ?? 0) ? (presentation.empoweredScale ?? 1) : 1,
    );
  });
  const initial = entityRef.current;
  return (
    <group ref={actor} position={[initial.x, 0.06, initial.z]}>
      <mesh ref={shield} visible={false} position={[0, 1, 0]}>
        <sphereGeometry args={[1.18, 12, 8]} />
        <meshBasicMaterial color="#82d9f4" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <group ref={stun} visible={false} position={[0, 2.4, 0]}>
        {[0, 1, 2].map((n) => (
          <mesh key={n} position={[Math.cos(n * 2.094) * 0.4, 0, Math.sin(n * 2.094) * 0.4]}>
            <octahedronGeometry args={[0.12]} />
            <meshBasicMaterial color="#ffe48b" />
          </mesh>
        ))}
      </group>
      <mesh ref={concealedMarker} visible={false} position={[0, 2.4, 0]}>
        <octahedronGeometry args={[0.16]} />
        <meshBasicMaterial color="#b4f589" />
      </mesh>
      <group scale={0.9}>
        <primitive object={prepared.model} dispose={null} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[0.5, 0.62, 24]} />
        <meshBasicMaterial color={TEAM_COLORS[team]} />
      </mesh>
      {local && (
        <mesh position={[0, 0.03, 1.05]}>
          <boxGeometry args={[0.06, 0.025, 0.65]} />
          <meshBasicMaterial color="#fff5c9" />
        </mesh>
      )}
    </group>
  );
}
