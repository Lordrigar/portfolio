import { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AbilityArea, AbilityTrail, ActorAbility, MistParticles } from './AbilityEffects.jsx';
import { EchoTrail, EchoReady, LectureArea } from './UltimateEffects.jsx';
import { primaryStats } from '../../shared/attacks/primary-aim.mjs';
import { mapFor } from '../../shared/world/map.mjs';
const urls = {
  bottle: '/games/karczmageddon/models/weapons/fox/fox-bottle.glb',
  restorative: '/games/karczmageddon/models/weapons/fox/fox-restorative-bottle.glb',
  coin: '/games/karczmageddon/models/weapons/gypsy-king/king-coin.glb',
  axe: '/games/karczmageddon/models/weapons/janosik/janosik-ciupaga.glb',
};
function Projectile({ shot, receivedAt, serverNow }) {
  const source = useLoader(GLTFLoader, urls[shot.kind] ?? urls.coin);
  const model = useMemo(() => source.scene.clone(true), [source]);
  const group = useRef(),
    art = useRef();
  useFrame((_, dt) => {
    const age = Math.max(0, Math.min(0.06, (performance.now() - receivedAt) / 1000));
    group.current.position.set(shot.x + (shot.vx ?? 0) * age, 0.95, shot.z + (shot.vz ?? 0) * age);
    art.current.rotation.x += dt * 13;
    art.current.rotation.z += dt * 7;
  });
  return (
    <group ref={group} position={[shot.x, 0.95, shot.z]}>
      {['restorative', 'axe'].includes(shot.kind) && shot.phase !== 'pause' && (
        <AbilityTrail
          kind={shot.kind === 'axe' ? (shot.phase === 'return' ? 'axe-return' : 'axe') : shot.kind}
          aimX={shot.trailAimX ?? shot.vx}
          aimZ={shot.trailAimZ ?? shot.vz}
          serverNow={serverNow}
          receivedAt={receivedAt}
        />
      )}
      {shot.kind === 'echo' && (
        <EchoTrail shot={shot} serverNow={serverNow} receivedAt={receivedAt} />
      )}
      <group ref={art}>
        {shot.kind === 'echo' ? (
          <mesh>
            <torusGeometry args={[0.55, 0.09, 6, 16, Math.PI]} />
            <meshBasicMaterial color="#8ce9fb" />
          </mesh>
        ) : (
          <primitive object={model} dispose={null} />
        )}
      </group>
      <mesh>
        <sphereGeometry args={[0.14, 6, 4]} />
        <meshBasicMaterial
          color={shot.kind === 'bottle' ? '#b5e56b' : '#ffe37d'}
          transparent
          opacity={0.35}
        />
      </mesh>
    </group>
  );
}
export default function WorldEffects({ snapshot, receivedAt, localPlayerId }) {
  if (!snapshot) return null;
  return (
    <>
      {(snapshot.projectiles ?? []).map((shot) => (
        <Projectile key={shot.id} shot={shot} receivedAt={receivedAt} serverNow={snapshot.now} />
      ))}
      {(snapshot.players ?? [])
        .filter(
          (p) =>
            p.visible !== false &&
            primaryStats(p).empoweredFor(p) &&
            p.ultimateUntil > snapshot.now,
        )
        .map((p) => (
          <EchoReady
            key={`echo-ready-${p.id}`}
            player={p}
            local={p.id === localPlayerId}
            serverNow={snapshot.now}
            receivedAt={receivedAt}
          />
        ))}
      {(snapshot.effects ?? [])
        .filter((e) => e.kind.startsWith('lecture') && e.expiresAt > snapshot.now)
        .map((effect) => (
          <LectureArea
            map={snapshot.map}
            key={`lecture-${effect.id}`}
            effect={effect}
            serverNow={snapshot.now}
            receivedAt={receivedAt}
          />
        ))}
      {(snapshot.players ?? [])
        .filter((p) => p.visible !== false && p.alive)
        .map((p) => (
          <ActorAbility
            key={`ability-${p.id}`}
            player={p}
            serverNow={snapshot.now}
            receivedAt={receivedAt}
          />
        ))}
      <MistParticles
        zones={snapshot.zones ?? []}
        serverNow={snapshot.now}
        receivedAt={receivedAt}
      />
      {(snapshot.axeThrows ?? []).map((axe) => {
        const owner = snapshot.players.find((p) => p.id === axe.ownerId && p.visible !== false);
        const x = axe.phase === 'return' ? owner?.x : axe.targetX,
          z = axe.phase === 'return' ? owner?.z : axe.targetZ;
        return (
          <Projectile
            key={`axe-${axe.id}`}
            shot={{
              ...axe,
              kind: axe.kind ?? 'axe',
              trailAimX: (x ?? axe.x) - axe.x,
              trailAimZ: (z ?? axe.z) - axe.z,
            }}
            receivedAt={receivedAt}
            serverNow={snapshot.now}
          />
        );
      })}
      {(snapshot.effects ?? [])
        .filter((effect) => !effect.kind.startsWith('lecture') && effect.expiresAt > snapshot.now)
        .slice(-12)
        .map((effect) => (
          <AbilityArea
            key={`effect-${effect.id}`}
            effect={effect}
            serverNow={snapshot.now}
            receivedAt={receivedAt}
          />
        ))}
      {(snapshot.zones ?? []).map((zone) => (
        <group key={zone.id} position={[zone.x, 0.065, zone.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[zone.radius, 24]} />
            <meshBasicMaterial
              color={zone.kind === 'mist' ? '#9b66b2' : '#749c32'}
              transparent
              opacity={0.7}
              depthWrite={false}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
            <ringGeometry args={[zone.radius - 0.045, zone.radius, 24]} />
            <meshBasicMaterial color="#d2ea7f" transparent opacity={0.8} />
          </mesh>
          {[-1, 0, 1].map((n, i) => (
            <mesh key={n} position={[n * 0.55, 0.08, ((i % 2) - 0.5) * 0.65]}>
              <sphereGeometry args={[0.09, 6, 4]} />
              <meshBasicMaterial color="#c9dc71" />
            </mesh>
          ))}
        </group>
      ))}
      {(snapshot.players ?? [])
        .filter(
          (p) =>
            p.visible !== false &&
            primaryStats(p).type === 'melee' &&
            snapshot.now - (p.attackAt || 0) < 240,
        )
        .map((p) => (
          <group
            key={p.id}
            position={[p.x, 0.09, p.z]}
            rotation={[0, Math.atan2(p.attackAimX ?? p.aimX, p.attackAimZ ?? p.aimZ), 0]}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry
                args={[
                  0.04,
                  primaryStats(p).range + mapFor(p).arena.playerRadius,
                  20,
                  1,
                  -Math.PI / 2 - (primaryStats(p).arc * Math.PI) / 360,
                  (primaryStats(p).arc * Math.PI) / 180,
                ]}
              />
              <meshBasicMaterial color="#fff0ad" transparent opacity={0.35} depthWrite={false} />
            </mesh>
          </group>
        ))}
    </>
  );
}
