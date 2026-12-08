import { normalized } from '../shared/fighters.mjs';

// The stick only previews while held. Release shares the mouse command counter,
// so retransmitted inputs cannot turn one gesture into repeated attacks.
export function createTouchAttack({ canUse, aim, release }) {
  let held = false, vector = { x: 0, z: 0 };
  const cancel = () => { held = false; vector = { x: 0, z: 0 }; };
  return {
    get holding() { return held; },
    get aiming() { return held && Math.hypot(vector.x, vector.z) > .1; },
    begin() {
      cancel(); if (!canUse()) return false;
      held = true; return true;
    },
    update(x, z) {
      if (!held) return;
      if (!canUse()) { cancel(); return; }
      vector = normalized(x, z);
      if (Math.hypot(vector.x, vector.z) > .1) aim(vector.x, vector.z);
    },
    finish() {
      const valid = held && canUse() && Math.hypot(vector.x, vector.z) > .1;
      const last = vector; cancel();
      if (!valid) return false;
      release(last.x, last.z); return true;
    },
    cancel,
  };
}
