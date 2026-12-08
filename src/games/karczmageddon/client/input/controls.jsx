import { touchAimResponse } from './aim-response.ts';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { createAbilityInput } from './ability-input.mjs';
import { createMouseAttack } from './mouse-attack.mjs';
import { createTouchAttack, touchPrimaryAim } from './touch-attack.mjs';
import { stickInput } from './stick-input.mjs';
import { screenToWorld } from '../scene/camera-rig.mjs';
import { neutralInput, normalized } from '../../shared/index.ts';

export function useArenaControls() {
  const active = useRef(false);
  const ownTeam = useRef(0);
  const store = useRef(null);
  if (!store.current) {
    const keys = new Set();
    const input = neutralInput(),
      mouse = createMouseAttack();
    let player = null;
    const abilities = createAbilityInput(input, () => active.current && !document.hidden);
    const aimTouch = (x, z) => {
      store.current.mouseAimActive = false;
      if (player) Object.assign(input, touchPrimaryAim(player, x, z, ownTeam.current));
    };
    const touchAttack = createTouchAttack({
      canUse: () => active.current && Boolean(player) && !document.hidden && !abilities.aiming,
      aim: aimTouch,
      release: (x, z) => {
        aimTouch(x, z);
        mouse.begin();
        mouse.release(input);
      },
    });
    const joystick = { x: 0, z: 0 };
    store.current = {
      configure(enabled, team) {
        active.current = enabled;
        ownTeam.current = team;
        if (!enabled) this.reset();
      },
      keys,
      get aiming() {
        return abilities.aiming;
      },
      set aiming(value) {
        if (value === null) abilities.cancel();
      },
      syncAbilities: (...args) => {
        player = args[0];
        abilities.sync(...args);
        touchAttack.refresh();
      },
      onAbilityRejected: (listener) => abilities.subscribeRejected(listener),
      isAbilityPending: (kind) => abilities.isPending(kind),
      get mouseAiming() {
        return mouse.aiming;
      },
      get touchAiming() {
        return touchAttack.aiming;
      },
      get touchHolding() {
        return touchAttack.holding;
      },
      beginTouchAttack() {
        if (!touchAttack.begin()) return false;
        mouse.cancel(true);
        this.mouseAimActive = false;
        return true;
      },
      aimTouchAttack: (x, z) => touchAttack.update(x, z),
      releaseTouchAttack: () => touchAttack.finish(),
      cancelTouchAttack: () => touchAttack.cancel(),
      read() {
        if (!active.current || document.hidden)
          return { ...input, moveX: 0, moveZ: 0, attack: false, fireSeq: 0 };
        const vector =
          Math.hypot(joystick.x, joystick.z) > 0.1
            ? joystick
            : {
                x:
                  Number(keys.has('KeyD') || keys.has('ArrowRight')) -
                  Number(keys.has('KeyA') || keys.has('ArrowLeft')),
                z:
                  Number(keys.has('KeyS') || keys.has('ArrowDown')) -
                  Number(keys.has('KeyW') || keys.has('ArrowUp')),
              };
        const world = screenToWorld(vector.x, vector.z, ownTeam.current);
        const move = normalized(world.x, world.z);
        return { ...input, ...mouse.read(), moveX: move.x, moveZ: move.z, attack: false };
      },
      reset() {
        keys.clear();
        joystick.x = joystick.z = 0;
        input.attack = false;
        this.aiming = null;
        touchAttack.cancel();
        mouse.cancel(true);
      },
      resetSession() {
        this.reset();
        mouse.resetSession();
        abilities.reset();
        input.skillSeq = input.ultSeq = 0;
      },
      begin(kind) {
        if (!abilities.begin(kind)) return false;
        touchAttack.cancel();
        mouse.cancel(true);
        return true;
      },
      beginMouse() {
        if (active.current && !document.hidden && !this.aiming && !touchAttack.holding)
          mouse.begin();
      },
      releaseMouse() {
        if (active.current && !document.hidden && !this.aiming) mouse.release(input);
        else mouse.cancel(true);
      },
      cancelMouse(discard = false) {
        mouse.cancel(discard);
      },
      finish(kind) {
        return abilities.finish(kind);
      },
      target(x, z) {
        input.targetX = x;
        input.targetZ = z;
      },
      targetScreen(x, z, p, range) {
        const world = screenToWorld(x, z, ownTeam.current);
        this.mouseAimActive = false;
        this.target(p.x + world.x * range, p.z + world.z * range);
        this.aim(world.x, world.z);
      },
      move(x, z) {
        joystick.x = x;
        joystick.z = z;
      },
      aim(x, z) {
        const length = Math.hypot(x, z);
        if (length > 0.001) {
          input.aimX = x / length;
          input.aimZ = z / length;
        }
      },
      aimScreen(x, z) {
        this.mouseAimActive = false;
        delete input.targetX;
        delete input.targetZ;
        const world = screenToWorld(x, z, ownTeam.current);
        this.aim(world.x, world.z);
      },
    };
  }
  useEffect(() => {
    const controlled = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);
    const down = (event) => {
      if (
        !active.current ||
        /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName) ||
        event.target.isContentEditable
      )
        return;
      if (event.code === 'Escape') {
        store.current.aiming = null;
        store.current.cancelMouse(true);
        store.current.cancelTouchAttack();
        return;
      }
      if (event.code === 'KeyE' || event.code === 'KeyQ') {
        event.preventDefault();
        if (!event.repeat) store.current.begin(event.code === 'KeyE' ? 'skill' : 'ult');
        return;
      }
      if (controlled.has(event.code)) {
        event.preventDefault();
        store.current.keys.add(event.code);
      }
    };
    const up = (event) => {
      store.current.keys.delete(event.code);
      if (event.code === 'KeyE' || event.code === 'KeyQ')
        store.current.finish(event.code === 'KeyE' ? 'skill' : 'ult');
    };
    const reset = () => store.current.reset();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
      reset();
    };
  }, []);
  return store.current;
}
export function MouseAim({ controls, playerRef }) {
  const { camera, gl } = useThree();
  const updateAim = useRef(() => {});
  useFrame(() => updateAim.current());
  useEffect(() => {
    const ray = new Raycaster(),
      pointer = new Vector2(),
      point = new Vector3();
    const plane = new Plane(new Vector3(0, 1, 0), 0);
    updateAim.current = () => {
      if (!controls.mouseAimActive) return;
      ray.setFromCamera(pointer, camera);
      if (ray.ray.intersectPlane(plane, point)) {
        controls.aim(point.x - playerRef.current.x, point.z - playerRef.current.z);
        controls.target(point.x, point.z);
      }
    };
    const leave = () => {
      controls.mouseAimActive = false;
    };
    const move = (event) => {
      if (event.pointerType !== 'mouse' || controls.touchHolding) return;
      const rect = gl.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        (-(event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      controls.mouseAimActive = true;
      updateAim.current();
    };
    const down = (event) => {
      if (event.pointerType === 'mouse' && event.button === 0) {
        move(event);
        controls.beginMouse();
        gl.domElement.setPointerCapture(event.pointerId);
      }
    };
    const up = (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || !controls.mouseAiming) return;
      if (document.elementFromPoint(event.clientX, event.clientY) === gl.domElement) {
        move(event);
        controls.releaseMouse();
      } else controls.cancelMouse(true);
      if (gl.domElement.hasPointerCapture(event.pointerId))
        gl.domElement.releasePointerCapture(event.pointerId);
    };
    const cancel = () => controls.cancelMouse();
    gl.domElement.addEventListener('pointerleave', leave);
    gl.domElement.addEventListener('pointermove', move);
    gl.domElement.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    gl.domElement.addEventListener('lostpointercapture', cancel);
    return () => {
      updateAim.current = () => {};
      leave();
      gl.domElement.removeEventListener('pointerleave', leave);
      gl.domElement.removeEventListener('pointermove', move);
      gl.domElement.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      gl.domElement.removeEventListener('lostpointercapture', cancel);
      controls.cancelMouse(true);
    };
  }, [camera, gl, controls, playerRef]);
  return null;
}
function Stick({ label, onChange, onBegin, onRelease, onCancel, releaseAttack = false }) {
  const pointer = useRef(null),
    button = useRef(null),
    knob = useRef(null);
  const update = (event) => {
    if (pointer.current !== event.pointerId) return;
    const bounds = button.current.getBoundingClientRect();
    const travel = (bounds.width - 46) / 2 - 3;
    const dx = event.clientX - bounds.left - bounds.width / 2,
      dz = event.clientY - bounds.top - bounds.height / 2;
    const value = releaseAttack ? touchAimResponse.sample(dx, dz) : stickInput(dx, dz, travel);
    knob.current.style.transform = `translate(${value.x * travel}px, ${value.z * travel}px)`;
    button.current.classList.toggle(
      'ka-stick-aiming',
      releaseAttack && Math.hypot(value.x, value.z) > 0.1,
    );
    onChange(value.x, value.z);
  };
  const end = (event, canceled = false) => {
    if (pointer.current !== event.pointerId) return;
    if (!canceled) update(event); // Capture the final direction before centering.
    pointer.current = null;
    if (canceled) onCancel?.();
    else onRelease?.();
    knob.current.style.transform = 'translate(0, 0)';
    button.current.classList.remove('ka-stick-aiming');
    onChange(0, 0);
    if (button.current.hasPointerCapture(event.pointerId))
      button.current.releasePointerCapture(event.pointerId);
  };
  return (
    <button
      ref={button}
      className="ka-stick"
      aria-label={label}
      onPointerDown={(event) => {
        if (pointer.current !== null || event.button !== 0 || onBegin?.() === false) return;
        event.preventDefault();
        pointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        update(event);
      }}
      onPointerMove={update}
      onPointerUp={(event) => end(event)}
      onPointerCancel={(event) => end(event, true)}
      onLostPointerCapture={(event) => end(event, true)}
    >
      <span ref={knob} className="ka-stick-knob" />
      <span className="ka-stick-label">{releaseAttack ? 'Release to fire' : label}</span>
    </button>
  );
}
export function TouchControls({ controls, visible }) {
  return (
    <div className={`ka-touch-controls ${visible ? 'ka-force-touch' : ''}`}>
      <Stick label="Move" onChange={(x, z) => controls.move(x, z)} />
      <Stick
        label="Aim & fire"
        releaseAttack
        onBegin={() => controls.beginTouchAttack()}
        onChange={(x, z) => controls.aimTouchAttack(x, z)}
        onRelease={() => controls.releaseTouchAttack()}
        onCancel={() => controls.cancelTouchAttack()}
      />
    </div>
  );
}
