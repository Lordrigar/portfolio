export const MODES = { '1v1': 1, '2v2': 2 };
export const teamSize = (room) => room.modeInfo?.teamSize ?? MODES[room.mode] ?? 1;
export const capacity = (room) => teamSize(room) * 2;
export function startProblem(room, { rematch = false } = {}) {
  if (room.players.length < 2) return 'At least two players are needed, one on each team.';
  if (room.players.length > capacity(room)) return 'Too many players for this match format.';
  if (room.players.some((p) => !p.connected)) return 'Waiting for reconnecting players.';
  if (room.players.some((p) => p.team !== 0 && p.team !== 1))
    return 'Assign everyone to a team before starting.';
  if ([0, 1].some((team) => room.players.every((p) => p.team !== team)))
    return 'Each team needs at least one player.';
  if ([0, 1].some((team) => room.players.filter((p) => p.team === team).length > teamSize(room)))
    return `Each team can have at most ${teamSize(room)} player${teamSize(room) === 1 ? '' : 's'}.`;
  if (new Set(room.players.map((p) => p.character)).size !== room.players.length)
    return 'Each character can only be picked once.';
  if (
    rematch
      ? room.players.some((p) => !p.bot && !room.rematchVotes?.includes(p.id))
      : room.players.some((p) => !p.ready)
  )
    return rematch ? 'Everyone must vote for a rematch.' : 'Everyone must ready up.';
  return '';
}
export function resetReadiness(room) {
  room.players.forEach((p) => {
    p.ready = Boolean(p.bot);
  });
  room.rematchVotes = [];
}
