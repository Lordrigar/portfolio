import { FIGHTERS, neutralInput } from './fighters.mjs';
import { SPAWNS } from './map.mjs';
export const DEFAULT_SETTINGS = { roundMinutes: 5, wins: 3 };
export const SETTING_VALUES = Array.from({ length: 10 }, (_, i) => i + 1);
export function validMatchSettings(settings) {
  return SETTING_VALUES.includes(settings.roundMinutes) && SETTING_VALUES.includes(settings.wins);
}
export function rulesFor(room = {}) {
  const { roundMinutes, wins } = { ...DEFAULT_SETTINGS, ...room.settings };
  const roundMs = roundMinutes * 60_000, countdownMs = 3000, breakMs = 3000;
  // Budget the longest decisive series plus one tied round, including breaks.
  return { countdownMs, breakMs, roundMs, wins, matchMs: 2 * wins * (roundMs + countdownMs + breakMs) };
}
export const RULES = rulesFor();
export const activeMatch = room => ['countdown', 'playing', 'round-result'].includes(room.phase);
export function resetCombatant(p) {
  Object.assign(p, SPAWNS[p.team??0], { vx: 0, vz: 0, hp: FIGHTERS[p.character].maxHp, maxHp: FIGHTERS[p.character].maxHp, alive: true,
    input: neutralInput(), inputAt: 0, nextAttackAt: 0, attackSeq: 0, attackAt: 0, lastHitAt: 0, damageRevealUntil:0, slowUntil: 0, poisonUntil: 0, poisonSources: new Map(), poisonRates: new Map(), mistExposure: 0, shield:0, shieldUntil:0, stunUntil:0, skillReadyAt:0, charge:null, leap:null, lecture:null, axeAway:false, trailUntil:0, echoSwings:0, echoUntil:0, ultimateUntil:0, actionName:'', actionSeq:0, actionAt:0, actionLockUntil:0, attackName:'', nextTrailAt:0, nextAxeRevealAt:0 });
  p.x+=(p.spawnOffset??0);
}
function clearHazards(room) {
  room.projectiles = []; room.zones = []; room.reveals = []; room.effects = []; room.axeThrows = [];
  for (const p of room.players) { p.input = neutralInput(); p.inputAt = 0; p.vx = p.vz = 0; p.poisonSources = new Map(); p.damageRevealUntil = p.poisonUntil = p.slowUntil = p.stunUntil = p.shield = p.shieldUntil = p.trailUntil = p.echoSwings = p.ultimateUntil = 0; p.charge = p.leap = p.lecture = null; p.axeAway = false; }
}
function prepareRound(room, now, rules) {
  clearHazards(room); room.players.forEach(p=>{const team=room.players.filter(q=>q.team===p.team);p.spawnOffset=team.length>1?(team.indexOf(p)===0?-1.4:1.4):0;resetCombatant(p);});
  room.phase = 'countdown'; room.phaseEndsAt = now + rules.countdownMs; room.roundEndsAt = 0; room.roundWinner = null; room.reason = '';
}
export function beginMatch(room, now, rules = rulesFor(room)) {
  room.scores = [0, 0]; room.round = 1; room.matchEndsAt = now + rules.matchMs;
  room.winner = null; room.rematchVotes = []; room.players.forEach(p => { p.ready = false; p.ultCharge = 0; });
  prepareRound(room, now, rules);
}
export function finishMatch(room, winner, reason) {
  clearHazards(room); room.phase = 'results'; room.winner = winner; room.reason = reason; room.phaseEndsAt = 0;
}
function finishRound(room, winner, reason, now, rules) {
  clearHazards(room); room.roundWinner = winner; room.reason = reason;
  if (winner !== null) room.scores[winner]++;
  if (winner !== null && room.scores[winner] >= rules.wins) finishMatch(room, winner, 'win-target');
  else { room.phase = 'round-result'; room.phaseEndsAt = now + rules.breakMs; }
}
export function updateRounds(room, now, rules = rulesFor(room)) {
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
    else if (new Set(alive.map(p=>p.team)).size===1 && new Set(room.players.map(p=>p.team)).size===2) finishRound(room, alive[0].team, 'elimination', now, rules);
    else if (now >= room.roundEndsAt) finishRound(room, null, 'round-timeout', now, rules);
  }
}
