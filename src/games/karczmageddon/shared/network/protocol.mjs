import { FIGHTERS, normalized } from '../index.ts';
export const SOCKET_PATH = '/games/karczmageddon/socket.io/';
export const MAX_PLAYERS = 10;
export const RECONNECT_MS = 15_000;
export function validCharacter(id) {
  return typeof id === 'string' && Object.hasOwn(FIGHTERS, id);
}
export function cleanNickname(value) {
  return typeof value === 'string'
    ? value
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .trim()
        .slice(0, 18) || 'Guest'
    : 'Guest';
}
export function parseInput(value) {
  if (!value || !Number.isSafeInteger(value.seq) || value.seq < 1 || value.seq > 1e9) return null;
  if (
    ![value.moveX, value.moveZ, value.aimX, value.aimZ].every(Number.isFinite) ||
    typeof value.attack !== 'boolean'
  )
    return null;
  const skillSeq = value.skillSeq ?? 0,
    ultSeq = value.ultSeq ?? 0,
    fireSeq = value.fireSeq ?? 0;
  if (![skillSeq, ultSeq, fireSeq].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9))
    return null;
  if (
    (value.targetX !== undefined && !Number.isFinite(value.targetX)) ||
    (value.targetZ !== undefined && !Number.isFinite(value.targetZ))
  )
    return null;
  const fire = {};
  if (fireSeq > 0) {
    if (![value.fireAimX, value.fireAimZ].every(Number.isFinite)) return null;
    const direction = normalized(value.fireAimX, value.fireAimZ);
    Object.assign(fire, { fireAimX: direction.x, fireAimZ: direction.z });
    if (value.fireTargetX !== undefined || value.fireTargetZ !== undefined) {
      if (![value.fireTargetX, value.fireTargetZ].every(Number.isFinite)) return null;
      Object.assign(fire, { fireTargetX: value.fireTargetX, fireTargetZ: value.fireTargetZ });
    }
  }
  const move = normalized(value.moveX, value.moveZ),
    aim = normalized(value.aimX, value.aimZ);
  return {
    seq: value.seq,
    moveX: move.x,
    moveZ: move.z,
    aimX: aim.x,
    aimZ: aim.z,
    attack: value.attack,
    skillSeq,
    ultSeq,
    fireSeq,
    ...fire,
    ...(value.targetX !== undefined ? { targetX: value.targetX } : {}),
    ...(value.targetZ !== undefined ? { targetZ: value.targetZ } : {}),
  };
}
