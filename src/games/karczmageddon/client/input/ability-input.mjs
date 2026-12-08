// Client feedback only. The server independently validates every cast.
import { abilityReady } from '../../shared/combat/ability-engine.ts';
export { abilityReady };
export function createAbilityInput(input, canInteract = () => true) {
  let player = null,
    now = 0,
    enabled = false,
    aiming = null;
  const pending = new Map(),
    listeners = new Set();
  const available = (kind) =>
    canInteract() && !pending.has(kind) && abilityReady(player, kind, now, enabled);
  const reject = (kind) => {
    for (const listener of listeners) listener(kind);
    return false;
  };
  return {
    get aiming() {
      return aiming;
    },
    available,
    isPending: (kind) => pending.has(kind),
    subscribeRejected(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    sync(nextPlayer, serverNow, active) {
      player = nextPlayer;
      now = serverNow;
      enabled = active;
      for (const [kind, seq] of pending)
        if ((player?.[kind === 'skill' ? 'skillAck' : 'ultAck'] ?? 0) >= seq) pending.delete(kind);
      if (aiming && !available(aiming)) aiming = null;
    },
    begin(kind) {
      if (!available(kind)) return reject(kind);
      aiming = kind;
      return true;
    },
    finish(kind) {
      if (aiming !== kind) return false;
      aiming = null;
      if (!available(kind)) return reject(kind);
      const key = kind === 'skill' ? 'skillSeq' : 'ultSeq';
      input[key]++;
      pending.set(kind, input[key]);
      return true;
    },
    cancel() {
      aiming = null;
    },
    reset() {
      aiming = null;
      pending.clear();
    },
  };
}
