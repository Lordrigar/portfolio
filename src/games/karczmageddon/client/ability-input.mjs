// Client feedback only. The server independently validates every cast.
export function abilityReady(player, kind, now, enabled = true) {
  if (!enabled || !player?.alive || player.connected === false || player.stunUntil > now) return false;
  // Stopping Krecik's active charge remains available during its cooldown.
  if (kind === 'skill' && player.charge) return true;
  if (player.leap || player.lecture || player.actionLockUntil > now) return false;
  if (kind === 'skill') return !(player.skillReadyAt > now) && !player.axeAway;
  if (kind === 'ult') return (player.ultCharge ?? 0) >= 100 && !player.charge && !(player.ultimateUntil > now);
  return false;
}
export function createAbilityInput(input, canInteract = () => true) {
  let player = null, now = 0, enabled = false, aiming = null;
  const pending = new Map(), listeners = new Set();
  const available = kind => canInteract() && !pending.has(kind) && abilityReady(player, kind, now, enabled);
  const reject = kind => { for (const listener of listeners) listener(kind); return false; };
  return {
    get aiming() { return aiming; },
    available,
    isPending: kind => pending.has(kind),
    subscribeRejected(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    sync(nextPlayer, serverNow, active) {
      player = nextPlayer; now = serverNow; enabled = active;
      for (const [kind, seq] of pending) if ((player?.[kind === 'skill' ? 'skillAck' : 'ultAck'] ?? 0) >= seq) pending.delete(kind);
      if (aiming && !available(aiming)) aiming = null;
    },
    begin(kind) {
      if (!available(kind)) return reject(kind);
      aiming = kind; return true;
    },
    finish(kind) {
      if (aiming !== kind) return false;
      aiming = null;
      if (!available(kind)) return reject(kind);
      const key = kind === 'skill' ? 'skillSeq' : 'ultSeq';
      input[key]++; pending.set(kind, input[key]); return true;
    },
    cancel() { aiming = null; },
    reset() { aiming = null; pending.clear(); },
  };
}
