import { FIGHTERS, neutralInput } from './fighters.mjs';
import { SPAWNS } from './map.mjs';
export const RULES = { countdownMs: 3000, breakMs: 3000, roundMs: 90_000, matchMs: 600_000, wins: 3 };
export const activeMatch = room => ['countdown', 'playing', 'round-result'].includes(room.phase);
export function resetCombatant(p) {
  Object.assign(p, SPAWNS[p.team], { vx: 0, vz: 0, hp: FIGHTERS[p.character].maxHp, maxHp: FIGHTERS[p.character].maxHp, alive: true,
    input: neutralInput(), inputAt: 0, nextAttackAt: 0, attackSeq: 0, attackAt: 0, lastHitAt: 0, slowUntil: 0, poisonUntil: 0, poisonSources: new Map() });
}
function clearHazards(room) {
  room.projectiles = []; room.zones = []; room.reveals = [];
  for (const p of room.players) { p.input = neutralInput(); p.inputAt = 0; p.vx = p.vz = 0; p.poisonSources = new Map(); p.poisonUntil = p.slowUntil = 0; }
}
function prepareRound(room, now, rules) {
  clearHazards(room); room.players.forEach(resetCombatant);
  room.phase = 'countdown'; room.phaseEndsAt = now + rules.countdownMs; room.roundEndsAt = 0; room.roundWinner = null; room.reason = '';
}
export function beginMatch(room, now, rules = RULES) {
  room.scores = [0, 0]; room.round = 1; room.matchEndsAt = now + rules.matchMs;
  room.winner = null; room.rematchVotes = []; room.players.forEach(p => { p.ready = false; });
  prepareRound(room, now, rules);
}
export function finishMatch(room, winner, reason) {
  clearHazards(room); room.phase = 'results'; room.winner = winner; room.reason = reason; room.phaseEndsAt = 0;
}
function finishRound(room, winner, reason, now, rules) {
  clearHazards(room); room.roundWinner = winner; room.reason = reason;
  if (winner !== null) room.scores[winner]++;
  if (winner !== null && room.scores[winner] >= rules.wins) finishMatch(room, winner, 'first-to-three');
  else { room.phase = 'round-result'; room.phaseEndsAt = now + rules.breakMs; }
}
export function updateRounds(room, now, rules = RULES) {
  if (!activeMatch(room)) return;
  if (now >= room.matchEndsAt) {
    finishMatch(room, room.scores[0] === room.scores[1] ? null : room.scores[0] > room.scores[1] ? 0 : 1, 'match-timeout'); return;
  }
  if (room.phase === 'countdown' && now >= room.phaseEndsAt) {
    room.phase = 'playing'; room.roundEndsAt = now + rules.roundMs; room.phaseEndsAt = 0;
  }
  if (room.phase === 'round-result' && now >= room.phaseEndsAt) {
    room.round++; prepareRound(room, now, rules); return;
  }
  if (room.phase === 'playing') {
    const alive = room.players.filter(p => p.alive);
    if (!alive.length) finishRound(room, null, 'simultaneous', now, rules);
    else if (alive.length === 1 && room.players.length === 2) finishRound(room, alive[0].team, 'elimination', now, rules);
    else if (now >= room.roundEndsAt) finishRound(room, null, 'round-timeout', now, rules);
  }
}
