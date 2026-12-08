import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Float32BufferAttribute, DoubleSide } from 'three';
import {
  abilityPreview,
  attackPreview,
  clippedReach,
} from '../../shared/abilities/ability-aim.mjs';
const SEGMENTS = 48;
function sectorGeometry() {
  const fill = new BufferGeometry(),
    edge = new BufferGeometry();
  fill.setAttribute('position', new Float32BufferAttribute(new Float32Array(SEGMENTS * 9), 3));
  edge.setAttribute(
    'position',
    new Float32BufferAttribute(new Float32Array((SEGMENTS + 3) * 3), 3),
  );
  return { fill, edge };
}
function updateSector(group, shape, yaw, color) {
  group.visible = Boolean(shape);
  if (!shape) return;
  group.position.set(shape.x, 0.985, shape.z);
  const [fill, edge] = group.children,
    vertices = fill.geometry.attributes.position,
    points = edge.geometry.attributes.position;
  const arc = ((shape.arc ?? 360) * Math.PI) / 180,
    full = arc >= Math.PI * 2 - 1e-6;
  let previous = null,
    index = 0;
  const outline = [];
  if (!full) outline.push([0, 0, 0]);
  for (let i = 0; i <= SEGMENTS; i++) {
    const angle = yaw - arc / 2 + (arc * i) / SEGMENTS,
      radius = clippedReach(shape, angle, shape.radius);
    const p = [Math.sin(angle) * radius, 0, Math.cos(angle) * radius];
    outline.push(p);
    if (previous) {
      vertices.setXYZ(index++, 0, 0, 0);
      vertices.setXYZ(index++, ...previous);
      vertices.setXYZ(index++, ...p);
    }
    previous = p;
  }
  if (!full) outline.push([0, 0, 0]);
  outline.forEach((p, i) => points.setXYZ(i, ...p));
  vertices.needsUpdate = points.needsUpdate = true;
  edge.geometry.setDrawRange(0, outline.length);
  fill.material.color.set(color);
  edge.material.color.set(color);
}
export default function TargetPreview({ controls, playerRef }) {
  const range = useRef(),
    area = useRef(),
    cone = useRef(),
    lane = useRef();
  const shapes = useMemo(() => ({ area: sectorGeometry(), cone: sectorGeometry() }), []);
  useEffect(
    () => () => {
      for (const shape of Object.values(shapes)) {
        shape.fill.dispose();
        shape.edge.dispose();
      }
    },
    [shapes],
  );
  useFrame(() => {
    const p = playerRef.current,
      kind = controls.aiming || (controls.mouseAiming || controls.touchAiming ? 'attack' : null);
    range.current.visible =
      area.current.visible =
      cone.current.visible =
      lane.current.visible =
        false;
    if (!kind || !p?.character) return;
    const preview =
      kind === 'attack'
        ? attackPreview(p, controls.read())
        : abilityPreview(p, controls.read(), kind);
    const { color, yaw } = preview;
    updateSector(cone.current, preview.cone, yaw, color);
    updateSector(area.current, preview.area, 0, color);
    if (preview.range) {
      const r = preview.range;
      range.current.visible = true;
      range.current.position.set(r.x, 0.97, r.z);
      range.current.scale.setScalar(r.radius);
      range.current.material.color.set(color);
    }
    if (preview.lane) {
      const { from, to, width } = preview.lane,
        length = Math.hypot(to.x - from.x, to.z - from.z);
      lane.current.visible = length > 0.02;
      lane.current.position.set(from.x, 0.975, from.z);
      lane.current.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      lane.current.scale.set(width, 1, Math.max(0.001, length));
      for (const child of lane.current.children) child.material.color.set(color);
    }
  });
  const sector = (name, ref) => (
    <group ref={ref} visible={false}>
      <mesh geometry={shapes[name].fill} frustumCulled={false}>
        <meshBasicMaterial
          color="#9ce4f2"
          transparent
          opacity={0.16}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
      <line geometry={shapes[name].edge} frustumCulled={false}>
        <lineBasicMaterial color="#9ce4f2" transparent opacity={0.9} depthWrite={false} />
      </line>
    </group>
  );
  return (
    <>
      {sector('cone', cone)}
      {sector('area', area)}
      <mesh ref={range} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.993, 1, 80]} />
        <meshBasicMaterial color="#9ce4f2" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      <group ref={lane} visible={false}>
        <mesh position={[0, 0, 0.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color="#9ce4f2" transparent opacity={0.28} depthWrite={false} />
        </mesh>
        {[-0.5, 0.5].map((x) => (
          <mesh key={x} position={[x, 0.005, 0.5]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.09, 1]} />
            <meshBasicMaterial color="#9ce4f2" transparent opacity={0.9} depthWrite={false} />
          </mesh>
        ))}
        <mesh position={[0, 0.005, 1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.5, 0.018]} />
          <meshBasicMaterial color="#9ce4f2" transparent opacity={0.95} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
}
