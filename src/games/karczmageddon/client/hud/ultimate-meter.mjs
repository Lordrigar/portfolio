import { ultimateCost } from '../../shared/characters/ultimate-config.ts';
// Presentation of authoritative snapshots only: never accumulate charge locally.
export function ultimateMeterState(player, now) {
  const charge = Number.isFinite(player.ultCharge) ? player.ultCharge : 0;
  const cost = ultimateCost(player);
  const points = Math.max(0, Math.min(cost, charge));
  const percent = (points / cost) * 100;
  const active = player.ultimateUntil > now;
  const phase = active ? 'active' : percent >= 100 ? 'ready' : 'charging';
  const seconds = active ? Math.max(1, Math.ceil((player.ultimateUntil - now) / 1000)) : 0;
  const label = active
    ? `ACTIVE · ${seconds}s`
    : phase === 'ready'
      ? 'READY'
      : `${Math.floor(points)} / ${cost}`;
  return {
    points,
    cost,
    phase,
    percent,
    label,
    valueText: active
      ? `Active, ${seconds} seconds remaining. Charge ${Math.floor(points)} of ${cost} points.`
      : phase === 'ready'
        ? `${cost} of ${cost} points. Ready to aim.`
        : `${Math.floor(points)} of ${cost} points charged.`,
  };
}
