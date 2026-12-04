import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { screenToWorld } from './camera-rig.mjs';
import { neutralInput, normalized } from '../shared/fighters.mjs';

export function useArenaControls(enabled = true, team = 0) {
  const active = useRef(enabled); active.current = enabled;
  const ownTeam = useRef(team); ownTeam.current = team;
  const store = useRef(null);
  if (!store.current) {
    const keys = new Set();
    const input = neutralInput();
    const joystick = { x: 0, z: 0 };
    store.current = {
      keys,
      read() {
        if (!active.current || document.hidden) return { ...input, moveX: 0, moveZ: 0, attack: false };
        const vector = Math.hypot(joystick.x, joystick.z) > 0.1 ? joystick : {
          x: Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')),
          z: Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')),
        };
        const world = screenToWorld(vector.x, vector.z, ownTeam.current);
        const move = normalized(world.x, world.z);
        return { ...input, moveX: move.x, moveZ: move.z };
      },
      reset() { keys.clear(); joystick.x = joystick.z = 0; input.attack = false; },
      move(x, z) { joystick.x = x; joystick.z = z; },
      aim(x, z) { const length = Math.hypot(x, z); if (length > 0.001) { input.aimX = x / length; input.aimZ = z / length; } },
      aimScreen(x, z) { this.mouseAimActive = false; const world = screenToWorld(x, z, ownTeam.current); this.aim(world.x, world.z); },
      attack(held) { input.attack = held; },
    };
  }
  useEffect(() => {
    const controlled = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const down = event => {
      if (!active.current || /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName) || event.target.isContentEditable) return;
      if (controlled.has(event.code)) { event.preventDefault(); store.current.keys.add(event.code); }
    };
    const up = event => { store.current.keys.delete(event.code); };
    const reset = () => store.current.reset();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    window.addEventListener('blur', reset); document.addEventListener('visibilitychange', reset);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', reset); document.removeEventListener('visibilitychange', reset); reset(); };
  }, []);
  useEffect(() => { if (!enabled) store.current.reset(); }, [enabled]);
  return store.current;
}
export function MouseAim({ controls, playerRef }) {
  const { camera, gl } = useThree();
  const updateAim = useRef(() => {});
  useFrame(() => updateAim.current());
  useEffect(() => {
    const ray = new Raycaster(), pointer = new Vector2(), point = new Vector3();
    const plane = new Plane(new Vector3(0, 1, 0), 0);
    updateAim.current = () => {
      if (!controls.mouseAimActive) return;
      ray.setFromCamera(pointer, camera);
      if (ray.ray.intersectPlane(plane, point)) controls.aim(point.x - playerRef.current.x, point.z - playerRef.current.z);
    };
    const leave = () => { controls.mouseAimActive = false; };
    const move = event => {
      if (event.pointerType !== 'mouse') return;
      const rect = gl.domElement.getBoundingClientRect();
      pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
      controls.mouseAimActive = true; updateAim.current();
    };
    const down = event => { if (event.pointerType === 'mouse' && event.button === 0) { move(event); controls.attack(true); } };
    const up = event => { if (event.pointerType === 'mouse') controls.attack(false); };
    gl.domElement.addEventListener('pointerleave', leave);
    gl.domElement.addEventListener('pointermove', move); gl.domElement.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    return () => { updateAim.current = () => {}; leave(); gl.domElement.removeEventListener('pointerleave', leave); gl.domElement.removeEventListener('pointermove', move); gl.domElement.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); controls.attack(false); };
  }, [camera, gl, controls, playerRef]);
  return null;
}
function Stick({ label, onChange }) {
  const pointer = useRef(null), button = useRef(null), knob = useRef(null);
  const update = event => {
    if (pointer.current !== event.pointerId) return;
    const bounds = button.current.getBoundingClientRect();
    const x = (event.clientX - bounds.left - bounds.width / 2) / 42;
    const z = (event.clientY - bounds.top - bounds.height / 2) / 42;
    const move = normalized(x, z);
    knob.current.style.transform = `translate(${move.x * 32}px, ${move.z * 32}px)`;
    onChange(Math.hypot(x, z) < 0.16 ? 0 : move.x, Math.hypot(x, z) < 0.16 ? 0 : move.z);
  };
  const end = event => {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null; knob.current.style.transform = 'translate(0, 0)'; onChange(0, 0);
    if (button.current.hasPointerCapture(event.pointerId)) button.current.releasePointerCapture(event.pointerId);
  };
  return <button ref={button} className="ka-stick" aria-label={label} onPointerDown={event => {
    if (pointer.current !== null) return;
    event.preventDefault(); pointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); update(event);
  }} onPointerMove={update} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
    <span ref={knob} className="ka-stick-knob" /><span className="ka-stick-label">{label}</span>
  </button>;
}
export function TouchControls({ controls, visible }) {
  return <div className={`ka-touch-controls ${visible ? 'ka-force-touch' : ''}`}>
    <Stick label="Move" onChange={(x, z) => controls.move(x, z)} />
    <Stick label="Aim & fire" onChange={(x, z) => { if (Math.hypot(x, z) > 0.1) controls.aimScreen(x, z); controls.attack(Math.hypot(x, z) > 0.18); }} />
  </div>;
}
