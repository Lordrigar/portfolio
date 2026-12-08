import { normalized } from '../../shared/index.ts';
import { primaryStats } from '../../shared/attacks/primary-aim.mjs';
import { screenToWorld } from '../scene/camera-rig.mjs';

export function touchPrimaryAim(player, x, z, team) {
  const vector = normalized(x, z),
    world = screenToWorld(vector.x, vector.z, team);
  const length = Math.hypot(world.x, world.z),
    range = primaryStats(player).range;
  return {
    aimX: length ? world.x / length : player.aimX,
    aimZ: length ? world.z / length : player.aimZ,
    targetX: player.x + world.x * range,
    targetZ: player.z + world.z * range,
  };
}

// The stick only previews while held. Release shares the mouse command counter,
// so retransmitted inputs cannot turn one gesture into repeated attacks.
export function createTouchAttack({ canUse, aim, release }) {
  let held = false,
    vector = { x: 0, z: 0 };
  const cancel = () => {
    held = false;
    vector = { x: 0, z: 0 };
  };
  return {
    get holding() {
      return held;
    },
    get aiming() {
      return held && Math.hypot(vector.x, vector.z) > 0.1;
    },
    refresh() {
      if (this.aiming && canUse()) aim(vector.x, vector.z);
    },
    begin() {
      cancel();
      if (!canUse()) return false;
      held = true;
      return true;
    },
    update(x, z) {
      if (!held) return;
      if (!canUse()) {
        cancel();
        return;
      }
      vector = normalized(x, z);
      if (Math.hypot(vector.x, vector.z) > 0.1) aim(vector.x, vector.z);
    },
    finish() {
      const valid = held && canUse() && Math.hypot(vector.x, vector.z) > 0.1;
      const last = vector;
      cancel();
      if (!valid) return false;
      release(last.x, last.z);
      return true;
    },
    cancel,
  };
}
