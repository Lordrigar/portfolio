// Presentation of authoritative snapshots only: never accumulate charge locally.
export function ultimateMeterState(player, now) {
  const charge = Number.isFinite(player.ultCharge) ? player.ultCharge : 0;
  const percent = Math.max(0, Math.min(100, charge));
  const active = player.ultimateUntil > now;
  const phase = active ? 'active' : percent >= 100 ? 'ready' : 'charging';
  const seconds = active ? Math.max(1, Math.ceil((player.ultimateUntil - now) / 1000)) : 0;
  const label = active
    ? `ACTIVE · ${seconds}s`
    : phase === 'ready'
      ? 'READY'
      : `${Math.floor(percent)}%`;
  return {
    phase,
    percent,
    label,
    valueText: active
      ? `Active, ${seconds} seconds remaining. Charge ${Math.floor(percent)} percent.`
      : phase === 'ready'
        ? 'Fully charged. Ready to aim.'
        : `${Math.floor(percent)} percent charged.`,
  };
}
