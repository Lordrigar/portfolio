import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
function NeonPart({ size, position, color, rotation }) {
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={2.2}
        toneMapped={false}
      />
    </mesh>
  );
}
function HealthSymbol({ color }) {
  return (
    <>
      <NeonPart size={[0.28, 1, 0.22]} color={color} />
      <NeonPart size={[1, 0.28, 0.22]} color={color} />
    </>
  );
}
function SwordSymbol({ color }) {
  return (
    <group rotation={[0, 0, -0.35]}>
      <NeonPart size={[0.2, 0.95, 0.12]} position={[0, 0.18, 0]} color={color} />
      <mesh position={[0, 0.77, 0]}>
        <coneGeometry args={[0.15, 0.28, 4]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
      <NeonPart size={[0.7, 0.12, 0.19]} position={[0, -0.32, 0]} color={color} />
      <NeonPart size={[0.12, 0.36, 0.15]} position={[0, -0.55, 0]} color="#ffb2b8" />
    </group>
  );
}
const symbols = { health: HealthSymbol, 'damage-boost': SwordSymbol };
function WorldPickup({ pickup }) {
  const art = useRef(),
    halo = useRef();
  useFrame(({ clock }, dt) => {
    if (!art.current || !halo.current) return;
    art.current.position.y = 1.15 + Math.sin(clock.elapsedTime * 2.8 + pickup.x) * 0.12;
    art.current.rotation.y += Math.min(dt, 0.1) * 0.8;
    halo.current.material.opacity = 0.12 + Math.sin(clock.elapsedTime * 3) * 0.035;
  });
  const Symbol = symbols[pickup.type];
  if (!Symbol) return null;
  return (
    <group position={[pickup.x, 0, pickup.z]}>
      <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.62, 0.73, 32]} />
        <meshBasicMaterial color={pickup.color} toneMapped={false} />
      </mesh>
      <mesh ref={halo} position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.05, 32]} />
        <meshBasicMaterial
          color={pickup.color}
          transparent
          opacity={0.12}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <group ref={art} position={[0, 1.15, 0]}>
        <Symbol color={pickup.color} />
        <mesh>
          <sphereGeometry args={[0.72, 12, 8]} />
          <meshBasicMaterial
            color={pickup.color}
            transparent
            opacity={0.06}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}
export default function WorldPickups({ pickups }) {
  return (pickups ?? [])
    .filter((p) => p.available)
    .map((p) => <WorldPickup key={p.id} pickup={p} />);
}
