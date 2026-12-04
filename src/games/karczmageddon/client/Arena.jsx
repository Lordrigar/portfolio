import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { ARENA, COVER, SPAWNS } from '../shared/map.mjs';

export const TEAM_COLORS = ['#55d8ed', '#ff9467'];
function Block({ position, size, color, ...props }) {
  return <mesh position={position} castShadow receiveShadow {...props}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.95} /></mesh>;
}
function Barrel({ x, z }) {
  return <group position={[x, 0, z]}>
    <mesh position={[0, 0.48, 0]} castShadow receiveShadow><cylinderGeometry args={[0.38, 0.34, 0.92, 8]} /><meshStandardMaterial color="#9e6544" /></mesh>
    {[0.2, 0.75].map(y => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.39, 0.39, 0.07, 8]} /><meshStandardMaterial color="#454c5a" /></mesh>)}
  </group>;
}
function Tree({ x, z }) {
  return <group position={[x, 0, z]}>
    <Block position={[0, 0.7, 0]} size={[0.28, 1.4, 0.28]} color="#76503b" />
    {[1.4, 2, 2.5].map((y, i) => <mesh key={y} position={[0, y, 0]} castShadow><coneGeometry args={[1.1 - i * 0.2, 1.5, 5]} /><meshStandardMaterial color={['#3f7664', '#508b6b', '#68a077'][i]} /></mesh>)}
  </group>;
}
export function ArenaCamera() {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    camera.position.set(0, 27, 19);
    camera.lookAt(0, 0, 0);
    camera.zoom = Math.min(size.width / (ARENA.width + 3), size.height / 23);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}
export default function Arena() {
  return <>
    <color attach="background" args={['#a6c5c6']} />
    <ambientLight intensity={0.8} />
    <hemisphereLight args={['#e5f1ff', '#827258', 1.5]} />
    <directionalLight position={[-10, 20, 7]} intensity={2.5} color="#fff0cf" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={16} shadow-camera-bottom={-16} shadow-bias={-0.0007} />
    <ArenaCamera />
    <Block position={[0, -0.45, 0]} size={[32, 0.8, 24]} color="#5f9478" />
    <Block position={[0, -0.025, 0]} size={[ARENA.width, 0.1, ARENA.depth]} color="#c3b38b" />
    <Block position={[0, 0.03, 0]} size={[25.8, 0.015, 3]} color="#d9c9a7" />
    {[-6.3, 6.3].map(z => <Block key={z} position={[0, 0.035, z]} size={[25.8, 0.015, 1.8]} color="#d1bf98" />)}
    {COVER.map(item => item.kind === 'barrels'
      ? <group key={item.id}><Barrel x={item.x - 0.4} z={item.z - 0.4} /><Barrel x={item.x + 0.4} z={item.z + 0.4} /></group>
      : <group key={item.id}>
        <Block position={[item.x, item.h / 2, item.z]} size={[item.w, item.h, item.d]} color="#74828c" />
        <Block position={[item.x, item.h + 0.07, item.z]} size={[item.w + 0.08, 0.14, item.d + 0.08]} color="#a6b0ae" />
        {item.kind === 'well' && <Block position={[item.x, item.h + 0.15, item.z]} size={[1.5, 0.03, 1.5]} color="#4b96a4" />}
      </group>)}
    {SPAWNS.map((spawn, index) => <group key={index}>
      <mesh position={[spawn.x, 0.055, spawn.z]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1, 1.2, 32]} /><meshBasicMaterial color={TEAM_COLORS[index]} /></mesh>
      <Block position={[spawn.x, 1, -8.7]} size={[0.12, 2, 0.12]} color="#705044" />
      <Block position={[spawn.x + 0.45, 1.55, -8.7]} size={[0.8, 0.55, 0.08]} color={TEAM_COLORS[index]} />
    </group>)}
    {[-1, 1].map(side => <group key={side}>
      <Block position={[0, 0.35, side * 9.35]} size={[27, 0.7, 0.28]} color="#795d4a" />
      <Block position={[side * 13.35, 0.35, 0]} size={[0.28, 0.7, 18.8]} color="#795d4a" />
      {[-12, -8, -4, 0, 4, 8, 12].map(x => <Block key={x} position={[x, 0.55, side * 9.35]} size={[0.3, 1.1, 0.3]} color="#5d4c43" />)}
      <Tree x={side * 14.5} z={-6} /><Tree x={side * 14.6} z={5.5} />
    </group>)}
    <group position={[0, 0, -11]}>
      <Block position={[0, 0.8, 0]} size={[6, 1.6, 2]} color="#805640" />
      <mesh position={[0, 1.95, 0]} rotation={[0, 0, Math.PI / 4]} castShadow><boxGeometry args={[4.5, 4.5, 0.4]} /><meshStandardMaterial color="#9f5747" /></mesh>
    </group>
  </>;
}
