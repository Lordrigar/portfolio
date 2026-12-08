import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Vector3 } from 'three';

// A world-anchored DOM HUD keeps text crisp at every device pixel ratio. Its
// position updates without React state or per-frame component renders.
export function useHealthBar({ color, local, allied }) {
  const { gl, camera, size } = useThree();
  const nodes = useRef(null),
    last = useRef(''),
    point = useMemo(() => new Vector3(), []);
  useEffect(() => {
    const root = document.createElement('div');
    root.className = 'ka-overhead-health';
    root.hidden = true;
    root.setAttribute('role', 'img');
    const tag = document.createElement('div');
    tag.className = 'ka-overhead-tag';
    const track = document.createElement('div');
    track.className = 'ka-overhead-track';
    const fill = document.createElement('div');
    fill.className = 'ka-overhead-fill';
    const numbers = document.createElement('strong');
    numbers.className = 'ka-overhead-numbers';
    const shield = document.createElement('div');
    shield.className = 'ka-overhead-shield';
    track.append(fill, numbers);
    root.append(tag, track, shield);
    gl.domElement.parentElement.append(root);
    nodes.current = { root, tag, fill, numbers, shield };
    last.current = '';
    return () => {
      root.remove();
      nodes.current = null;
    };
  }, [gl]);
  return (p, actor) => {
    const n = nodes.current;
    if (!n) return;
    if (p.visible === false || !Number.isFinite(p.hp) || !Number.isFinite(p.maxHp)) {
      n.root.hidden = true;
      return;
    }
    actor.getWorldPosition(point);
    point.y += 2.65;
    point.project(camera);
    n.root.hidden =
      point.z < -1 || point.z > 1 || Math.abs(point.x) > 1.2 || Math.abs(point.y) > 1.2;
    if (n.root.hidden) return;
    n.root.style.transform = `translate3d(${((point.x + 1) * size.width) / 2}px,${((1 - point.y) * size.height) / 2}px,0) translate(-50%,-100%)`;
    const hp = Math.max(0, Math.ceil(p.hp)),
      max = Math.max(1, Math.ceil(p.maxHp)),
      shield = Math.max(0, Math.ceil(p.shield ?? 0));
    const relation = local ? 'YOU' : allied ? 'ALLY' : 'ENEMY';
    const stamp = [hp, max, shield, relation, p.concealed, p.alive, color, p.nickname].join('|');
    if (stamp === last.current) return;
    last.current = stamp;
    n.root.style.setProperty('--health-team', color);
    n.root.classList.toggle('ka-low-health', hp / max <= 0.25);
    n.root.classList.toggle('ka-is-enemy', !allied);
    n.tag.textContent =
      p.alive === false
        ? 'KNOCKED OUT'
        : `${relation}${allied && p.concealed ? ' · BUSH COVER' : ''}`;
    n.fill.style.width = `${Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100))}%`;
    n.numbers.textContent = `${hp} / ${max}`;
    n.shield.hidden = shield === 0;
    n.shield.textContent = `+${shield} SHIELD`;
    n.root.setAttribute(
      'aria-label',
      `${p.nickname ?? p.character}: ${hp} of ${max} health${shield ? `, ${shield} shield` : ''}${allied && p.concealed ? ', in bush cover' : ''}`,
    );
  };
}
