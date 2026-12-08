import { useLayoutEffect, useMemo, useRef } from 'react';
import { Matrix4, Vector3 } from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { DEFAULT_MAP } from '../../shared/world/map.mjs';

import { BUSH_VISION, insideBush } from '../../shared/world/visibility.mjs';
import { cameraFrame } from './camera-rig.mjs';

export const TEAM_COLORS = ['#55d8ed', '#ff9467'];
function Block({ position, size, color, ...props }) {
  return (
    <mesh position={position} castShadow receiveShadow {...props}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
}
function Barrel({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.34, 0.92, 8]} />
        <meshStandardMaterial color="#9e6544" />
      </mesh>
      {[0.2, 0.75].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.39, 0.39, 0.07, 8]} />
          <meshStandardMaterial color="#454c5a" />
        </mesh>
      ))}
    </group>
  );
}
function Tree({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <Block position={[0, 0.7, 0]} size={[0.28, 1.4, 0.28]} color="#76503b" />
      {[1.4, 2, 2.5].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <coneGeometry args={[1.1 - i * 0.2, 1.5, 5]} />
          <meshStandardMaterial color={['#3f7664', '#508b6b', '#68a077'][i]} />
        </mesh>
      ))}
    </group>
  );
}
function Bushes({ playerRef, bushes: BUSHES }) {
  const last = useRef({ x: Infinity, z: Infinity, alive: null }),
    matrix = useMemo(() => new Matrix4(), []);
  const mesh = useRef();
  const transforms = useMemo(
    () =>
      BUSHES.flatMap((bush) => {
        const result = [];
        for (let x = -bush.w / 2 + 0.35; x < bush.w / 2; x += 0.7)
          for (let z = -bush.d / 2 + 0.35; z < bush.d / 2; z += 0.7) {
            const matrix = new Matrix4();
            matrix.makeScale(0.65, 0.55 + Math.sin(x * 13 + z * 7) * 0.08, 0.65);
            matrix.setPosition(bush.x + x, 0.34, bush.z + z);
            result.push({ matrix, x: bush.x + x, z: bush.z + z, bush, height: matrix.elements[5] });
          }
        return result;
      }),
    [BUSHES],
  );
  useLayoutEffect(() => {
    transforms.forEach((item, i) => mesh.current.setMatrixAt(i, item.matrix));
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [transforms]);
  useFrame(() => {
    const p = playerRef?.current;
    if (!p) return;
    if (
      Math.hypot(p.x - last.current.x, p.z - last.current.z) < 0.04 &&
      p.alive === last.current.alive
    )
      return;
    last.current = { x: p.x, z: p.z, alive: p.alive };
    transforms.forEach((item, i) => {
      const d = Math.hypot(item.x - p.x, item.z - p.z);
      const clear =
        p.alive && insideBush(item.bush, p) ? Math.max(0, Math.min(1, (BUSH_VISION - d) / 0.4)) : 0;
      matrix.copy(item.matrix);
      matrix.elements[5] = item.height * (1 - clear * 0.78);
      matrix.elements[13] = 0.34 * (1 - clear * 0.65);
      mesh.current.setMatrixAt(i, matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {BUSHES.map((bush) => (
        <Block
          key={bush.id}
          position={[bush.x, 0.055, bush.z]}
          size={[bush.w, 0.02, bush.d]}
          color="#447845"
        />
      ))}
      <instancedMesh ref={mesh} args={[null, null, transforms.length]} receiveShadow>
        <icosahedronGeometry args={[0.8, 0]} />
        <meshStandardMaterial color="#5b994b" roughness={1} flatShading />
      </instancedMesh>
    </>
  );
}
export function ArenaCamera({ playerRef, team = 0 }) {
  const { camera, size } = useThree();
  const focus = useRef(new Vector3());
  const initialized = useRef(false);
  useLayoutEffect(() => {
    initialized.current = false;
  }, [team, playerRef]);
  useFrame((_, dt) => {
    const player = playerRef?.current ?? { x: 0, z: 8 };
    const frame = cameraFrame(player, team, size.width, size.height);
    const target = new Vector3(frame.x, 0, frame.z);
    if (!initialized.current || focus.current.distanceTo(target) > 12) {
      focus.current.copy(target);
      initialized.current = true;
    } else focus.current.lerp(target, 1 - Math.exp(-Math.min(dt, 0.1) * 10));
    camera.position.set(focus.current.x, 24, focus.current.z + frame.sign * 16);
    camera.lookAt(focus.current);
    if (camera.zoom !== frame.zoom) {
      camera.zoom = frame.zoom;
      camera.updateProjectionMatrix();
    }
  }, -1);
  return null;
}
export default function Arena({ playerRef, team, map = DEFAULT_MAP }) {
  const { arena: ARENA, cover: COVER, spawns: SPAWNS, bushes: BUSHES } = map;
  return (
    <>
      <color attach="background" args={['#a6c5c6']} />
      <ambientLight intensity={0.8} />
      <hemisphereLight args={['#e5f1ff', '#827258', 1.5]} />
      <directionalLight
        position={[-10, 20, 7]}
        intensity={2.5}
        color="#fff0cf"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
        shadow-bias={-0.0007}
      />
      <ArenaCamera playerRef={playerRef} team={team} />
      <Bushes key={map.id} playerRef={playerRef} bushes={BUSHES} />
      <Block
        position={[0, -0.45, 0]}
        size={[ARENA.width + 6, 0.8, ARENA.depth + 6]}
        color="#5f9478"
      />
      <Block position={[0, -0.025, 0]} size={[ARENA.width, 0.1, ARENA.depth]} color="#c3b38b" />
      <Block position={[0, 0.03, 0]} size={[ARENA.width - 0.2, 0.015, 3]} color="#d9c9a7" />
      {[-11, 11].map((z) => (
        <Block
          key={z}
          position={[0, 0.035, z]}
          size={[ARENA.width - 0.2, 0.015, 1.8]}
          color="#d1bf98"
        />
      ))}
      {COVER.map((item) =>
        item.kind === 'barrels' ? (
          <group key={item.id}>
            <Barrel x={item.x - 0.4} z={item.z - 0.4} />
            <Barrel x={item.x + 0.4} z={item.z + 0.4} />
          </group>
        ) : (
          <group key={item.id}>
            <Block
              position={[item.x, item.h / 2, item.z]}
              size={[item.w, item.h, item.d]}
              color="#74828c"
            />
            <Block
              position={[item.x, item.h + 0.07, item.z]}
              size={[item.w + 0.08, 0.14, item.d + 0.08]}
              color="#a6b0ae"
            />
            {item.kind === 'well' && (
              <Block
                position={[item.x, item.h + 0.15, item.z]}
                size={[1.5, 0.03, 1.5]}
                color="#4b96a4"
              />
            )}
          </group>
        ),
      )}
      {SPAWNS.map((spawn, index) => (
        <group key={index}>
          <mesh position={[spawn.x, 0.055, spawn.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1, 1.2, 32]} />
            <meshBasicMaterial color={TEAM_COLORS[index]} />
          </mesh>
          <Block position={[spawn.x - 2, 1, spawn.z]} size={[0.12, 2, 0.12]} color="#705044" />
          <Block
            position={[spawn.x - 1.55, 1.55, spawn.z]}
            size={[0.8, 0.55, 0.08]}
            color={TEAM_COLORS[index]}
          />
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            position={[0, 0.35, side * (ARENA.depth / 2 + 0.35)]}
            size={[ARENA.width + 1, 0.7, 0.28]}
            color="#795d4a"
          />
          <Block
            position={[side * (ARENA.width / 2 + 0.35), 0.35, 0]}
            size={[0.28, 0.7, ARENA.depth + 0.8]}
            color="#795d4a"
          />
          {[-20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20].map((x) => (
            <Block
              key={x}
              position={[x, 0.55, side * (ARENA.depth / 2 + 0.35)]}
              size={[0.3, 1.1, 0.3]}
              color="#5d4c43"
            />
          ))}
          <Tree x={side * 21.5} z={-6} />
          <Tree x={side * 21.6} z={5.5} />
        </group>
      ))}
      <group position={[0, 0, -18]}>
        <Block position={[0, 0.8, 0]} size={[6, 1.6, 2]} color="#805640" />
        <mesh position={[0, 1.95, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
          <boxGeometry args={[4.5, 4.5, 0.4]} />
          <meshStandardMaterial color="#9f5747" />
        </mesh>
      </group>
    </>
  );
}
