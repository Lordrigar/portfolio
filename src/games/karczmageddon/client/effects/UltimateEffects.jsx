import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  DoubleSide,
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
} from 'three';
import { mapFor } from '../../shared/world/map.mjs';
import { KITS } from '../../shared/index.ts';
import { segmentBox } from '../../shared/physics/queries.mjs';
function reach(origin, yaw, angle, radius, padding = 0, map = mapFor(origin)) {
  const end = {
    x: origin.x + Math.sin(yaw + angle) * radius,
    z: origin.z + Math.cos(yaw + angle) * radius,
  };
  let fraction = 1;
  for (const wall of map.cover) {
    const hit = segmentBox(origin, end, wall, padding);
    if (hit !== null) fraction = Math.min(fraction, hit);
  }
  return radius * fraction;
}
function Sparkles({ samples, kind, color, serverNow, receivedAt, createdAt = 0 }) {
  const mesh = useRef(),
    matrix = useMemo(() => new Matrix4(), []);
  useFrame(() => {
    const age = (serverNow + Math.min(100, performance.now() - receivedAt) - createdAt) / 1000;
    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i],
        phase = (((age * (kind === 'cone' ? 1.3 : 2) + i * 0.173) % 1) + 1) % 1;
      let x, y, z;
      if (kind === 'cone') {
        const radius = sample.limit * (0.08 + phase * 0.92);
        x = Math.sin(sample.angle) * radius;
        z = Math.cos(sample.angle) * radius;
        y = 0.15 + Math.sin(phase * Math.PI) * 0.35;
      } else if (kind === 'trail') {
        x = Math.sin(i * 7 + age * 10) * 0.12;
        y = Math.sin(i + age * 9) * 0.13;
        z = -phase * 1.6;
      } else {
        const angle = age * 2 + i * 2.399;
        x = Math.sin(angle) * 0.8;
        z = Math.cos(angle) * 0.8;
        y = 0.25 + phase * 1.2;
      }
      const scale = (kind === 'trail' ? 0.055 : 0.075) * (1 - phase * 0.6);
      matrix.makeScale(scale, scale, scale);
      matrix.setPosition(x, y, z);
      mesh.current.setMatrixAt(i, matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[null, null, samples.length]} frustumCulled={false}>
      <octahedronGeometry args={[1]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.9}
        blending={AdditiveBlending}
        depthWrite={false}
      />
    </instancedMesh>
  );
}
const trailSamples = Array.from({ length: 16 }, () => ({}));
export function EchoTrail({ shot, serverNow, receivedAt }) {
  return (
    <group rotation={[0, Math.atan2(shot.vx, shot.vz), 0]}>
      <Sparkles
        samples={trailSamples}
        kind="trail"
        color="#a2f5ff"
        serverNow={serverNow}
        receivedAt={receivedAt}
      />
      <mesh position={[0, -0.8, -0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.24, 0.8]} />
        <meshBasicMaterial color="#7fe8ff" transparent opacity={0.3} depthWrite={false} />
      </mesh>
    </group>
  );
}
export function EchoReady({ player, local, serverNow, receivedAt }) {
  const yaw = Math.atan2(player.aimX, player.aimZ),
    radius = KITS.janosik.echoRange;
  const length = reach(player, yaw, 0, radius, 0.12),
    samples = useMemo(() => Array.from({ length: 18 }, () => ({})), []);
  return (
    <group position={[player.x, 0.95, player.z]}>
      <Sparkles
        samples={samples}
        kind="aura"
        color="#a2f5ff"
        serverNow={serverNow}
        receivedAt={receivedAt}
      />
      {local && (
        <group rotation={[0, yaw, 0]}>
          <mesh position={[0, 0, length / 2]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.24, Math.max(0.001, length)]} />
            <meshBasicMaterial color="#7fe8ff" transparent opacity={0.2} depthWrite={false} />
          </mesh>
        </group>
      )}
      {Array.from({ length: player.echoSwings }, (_, i) => (
        <mesh key={i} position={[(i - (player.echoSwings - 1) / 2) * 0.24, 1.35, 0]}>
          <octahedronGeometry args={[0.1]} />
          <meshBasicMaterial color="#a2f5ff" />
        </mesh>
      ))}
    </group>
  );
}
export function LectureArea({ effect, serverNow, receivedAt, map }) {
  const yaw = Math.atan2(effect.aimX ?? 0, effect.aimZ ?? 1),
    half = (KITS['gypsy-king'].cone * Math.PI) / 360;
  const data = useMemo(() => {
    const vertices = [],
      points = [],
      samples = [];
    for (let i = 0; i <= 40; i++) {
      const angle = -half + (2 * half * i) / 40,
        radius = reach(effect, yaw, angle, effect.radius, 0, map);
      points.push([Math.sin(angle) * radius, 0, Math.cos(angle) * radius]);
      if (i) vertices.push(0, 0, 0, ...points[i - 1], ...points[i]);
      samples.push({ angle, limit: radius });
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    return { geometry, samples, points };
  }, [effect.x, effect.z, effect.radius, yaw, half, map]);
  useEffect(() => () => data.geometry.dispose(), [data]);
  return (
    <group position={[effect.x, 0.95, effect.z]} rotation={[0, yaw, 0]}>
      <mesh geometry={data.geometry}>
        <meshBasicMaterial
          color="#ffc977"
          transparent
          opacity={effect.kind === 'lecture-windup' ? 0.16 : 0.3}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
      <Sparkles
        samples={data.samples}
        kind="cone"
        color="#ffe5a0"
        serverNow={serverNow}
        receivedAt={receivedAt}
        createdAt={effect.createdAt}
      />
      {data.points
        .filter((_, i) => i % 4 === 0)
        .map(([x, , z], i) => (
          <mesh key={i} position={[x, 0.025, z]}>
            <sphereGeometry args={[0.07, 5, 4]} />
            <meshBasicMaterial color="#ffe8ae" />
          </mesh>
        ))}
    </group>
  );
}
