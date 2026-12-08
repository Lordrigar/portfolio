import { neutralInput } from '../../shared/index.ts';
import { movePlayer } from '../../shared/physics/movement.mjs';

const MAX_REPLAY_MS = 250,
  MAX_FRAME_MS = 100,
  SNAP_DISTANCE = 2;
// Presentation only: nothing here is sent as a position or used for damage.
// Keep the reconciled movement estimate separate from the position the camera
// and character see, so a snapshot cannot introduce a one-frame backwards jump.
export function createLocalMovement() {
  let predicted = null,
    shown = null,
    at = null,
    serverAt = 0,
    receivedAt = 0;
  let offsetX = 0,
    offsetZ = 0,
    history = [],
    lastInput = neutralInput();
  function clear() {
    predicted = shown = null;
    at = null;
    offsetX = offsetZ = 0;
    history = [];
    lastInput = neutralInput();
  }
  function reset(player, time) {
    clear();
    predicted = { ...player };
    shown = { ...player };
    at = receivedAt = time;
    serverAt = player.now;
    return shown;
  }
  function advance(player, input, ms, now) {
    // Shared collision/status rules, split to avoid long-frame tunnelling.
    for (let remaining = ms; remaining > 0;) {
      const step = Math.min(remaining, 1000 / 60);
      remaining -= step;
      movePlayer(player, input, step / 1000, now - remaining);
    }
  }
  function frame(input, time) {
    lastInput = input;
    if (!predicted) return null;
    const ms = Math.max(0, Math.min(MAX_FRAME_MS, time - at));
    at = time;
    // Do not keep walking through a lost connection or a suspended tab.
    if (time - receivedAt <= MAX_REPLAY_MS)
      advance(predicted, input, ms, serverAt + time - receivedAt);
    else predicted.vx = predicted.vz = 0;
    const decay = Math.exp(-ms / 80);
    offsetX *= decay;
    offsetZ *= decay;
    shown = { ...predicted, x: predicted.x + offsetX, z: predicted.z + offsetZ };
    return shown;
  }
  return {
    clear,
    reset,
    get pendingCount() {
      return history.length;
    },
    sent(input, time) {
      history.push({ input, at: time });
      if (history.length > 90) {
        history.shift();
        return true;
      }
      return false;
    },
    reconcile(player, time) {
      if (
        !predicted ||
        predicted.id !== player.id ||
        predicted.character !== player.character ||
        predicted.alive !== player.alive ||
        time - receivedAt > MAX_REPLAY_MS
      ) {
        return { value: reset(player, time), correction: 0 };
      }
      // Catch up the old trajectory before rebasing. Otherwise every snapshot
      // would consume the interval since the last frame without drawing motion.
      frame(lastInput, time);
      history = history.filter(({ input }) => input.seq > player.ack);
      const next = { ...player };
      // A packet is a held command, not one server tick. Replay elapsed time,
      // rather than adding a full tick per queued packet (which amplifies jitter).
      const replayStart = Math.max(time - MAX_REPLAY_MS, history[0]?.at ?? time);
      for (let i = 0; i < history.length; i++) {
        const start = Math.max(time - MAX_REPLAY_MS, history[i].at);
        const end = history[i + 1]?.at ?? time;
        if (end > start)
          advance(next, history[i].input, end - start, player.now + end - replayStart);
      }
      const correction = Math.hypot(predicted.x - next.x, predicted.z - next.z);
      offsetX = shown.x - next.x;
      offsetZ = shown.z - next.z;
      if (Math.hypot(offsetX, offsetZ) > SNAP_DISTANCE) offsetX = offsetZ = 0;
      predicted = next;
      at = receivedAt = time;
      serverAt = player.now + time - replayStart;
      shown = { ...next, x: next.x + offsetX, z: next.z + offsetZ };
      return { value: shown, correction };
    },
    frame,
  };
}
