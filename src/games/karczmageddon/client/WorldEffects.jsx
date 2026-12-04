import { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FIGHTERS } from '../shared/fighters.mjs';
const urls = ['/games/karczmageddon/models/weapons/fox/fox-bottle.glb', '/games/karczmageddon/models/weapons/gypsy-king/king-coin.glb'];
function Projectile({ shot, receivedAt }) {
  const source = useLoader(GLTFLoader, shot.kind === 'bottle' ? urls[0] : urls[1]);
  const model = useMemo(() => source.scene.clone(true), [source]);
  const group = useRef(), art = useRef();
  useFrame((_, dt) => {
    const age = Math.max(0, Math.min(0.06, (performance.now() - receivedAt) / 1000));
    group.current.position.set(shot.x + shot.vx * age, 0.95, shot.z + shot.vz * age);
    art.current.rotation.x += dt * 13;
    art.current.rotation.z += dt * 7;
  });
  return <group ref={group} position={[shot.x, 0.95, shot.z]}><group ref={art}><primitive object={model} dispose={null} /></group><mesh><sphereGeometry args={[0.14, 6, 4]} /><meshBasicMaterial color={shot.kind === 'bottle' ? '#b5e56b' : '#ffe37d'} transparent opacity={0.35} /></mesh></group>;
}
export default function WorldEffects({ snapshot, receivedAt }) {
  if (!snapshot) return null;
  return <>
    {(snapshot.projectiles ?? []).map(shot => <Projectile key={shot.id} shot={shot} receivedAt={receivedAt} />)}
    {(snapshot.reveals ?? []).filter(area => area.expiresAt > snapshot.now).map(area => <mesh key={`reveal-${area.id}`} position={[area.x, 0.95, area.z]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[area.radius - 0.06, area.radius, 36]} /><meshBasicMaterial color="#ffdb8a" transparent opacity={0.65} depthWrite={false} /></mesh>)}
    {(snapshot.zones ?? []).map(zone => <group key={zone.id} position={[zone.x, 0.065, zone.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[zone.radius, 24]} /><meshBasicMaterial color="#749c32" transparent opacity={0.7} depthWrite={false} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}><ringGeometry args={[zone.radius - 0.045, zone.radius, 24]} /><meshBasicMaterial color="#d2ea7f" transparent opacity={0.8} /></mesh>
      {[-1, 0, 1].map((n, i) => <mesh key={n} position={[n * 0.55, 0.08, (i % 2 - 0.5) * 0.65]}><sphereGeometry args={[0.09, 6, 4]} /><meshBasicMaterial color="#c9dc71" /></mesh>)}
    </group>)}
    {(snapshot.players ?? []).filter(p => p.visible !== false && FIGHTERS[p.character].attack.kind === 'melee' && snapshot.now - (p.attackAt || 0) < 240).map(p => <group key={p.id} position={[p.x, 0.09, p.z]} rotation={[0, Math.atan2(p.aimX, p.aimZ), 0]}><mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.7, FIGHTERS[p.character].attack.range, 20, 1, -Math.PI / 2 - FIGHTERS[p.character].attack.arc * Math.PI / 360, FIGHTERS[p.character].attack.arc * Math.PI / 180]} /><meshBasicMaterial color="#fff0ad" transparent opacity={0.35} depthWrite={false} /></mesh></group>)}
  </>;
}
