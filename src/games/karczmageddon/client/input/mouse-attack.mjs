// A release is a persistent, deduplicated command, not a held-fire pulse.
export function createMouseAttack() {
  let held = false,
    sequence = 0,
    command = { fireSeq: 0 };
  return {
    get aiming() {
      return held;
    },
    begin() {
      held = true;
    },
    release(input) {
      if (!held) return;
      held = false;
      command = {
        fireSeq: ++sequence,
        fireAimX: input.aimX,
        fireAimZ: input.aimZ,
        ...(Number.isFinite(input.targetX) && Number.isFinite(input.targetZ)
          ? { fireTargetX: input.targetX, fireTargetZ: input.targetZ }
          : {}),
      };
    },
    cancel(discard = false) {
      held = false;
      if (discard) command = { fireSeq: 0 };
    },
    resetSession() {
      held = false;
      sequence = 0;
      command = { fireSeq: 0 };
    },
    read() {
      return { ...command };
    },
  };
}
