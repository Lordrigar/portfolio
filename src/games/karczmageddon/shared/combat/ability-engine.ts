import { ULTIMATE } from '../config/balance.mjs';
import { characterFor } from '../characters/catalog.ts';
import type { AbilityContext, AbilitySlot, CombatWorld, Hits, Player } from '../types/contracts.ts';
import { revealAction } from '../world/visibility.mjs';
const slots: AbilitySlot[] = ['skill', 'ult'];
export const abilitiesFor = (p: Player) => characterFor(p.character).abilities;
export const abilityFor = (p: Player, slot: AbilitySlot) => abilitiesFor(p)[slot];
export function abilityReady(
  p: Player | undefined,
  slot: AbilitySlot,
  now: number,
  enabled = true,
): boolean {
  if (slot !== 'skill' && slot !== 'ult') return false;
  return Boolean(enabled && p && abilityFor(p, slot).ready(p, now, slot));
}
function context(
  world: CombatWorld,
  actor: Player,
  dt: number,
  now: number,
  hits: Hits,
): AbilityContext {
  return {
    world,
    actor,
    dt,
    now,
    hits,
    interrupt: (target) => interruptAbilities(world, target, now, hits),
  };
}
export function interruptAbilities(world: CombatWorld, p: Player, now: number, hits: Hits) {
  const ctx = context(world, p, 0, now, hits);
  for (const ability of Object.values(abilitiesFor(p))) ability.interrupt(ctx);
}
export function expireAbilities(world: CombatWorld, now: number) {
  world.effects = (world.effects ?? []).filter((effect) => effect.expiresAt > now);
  world.axeThrows ??= [];
  for (const p of world.players) {
    if (p.shieldUntil <= now) p.shield = 0;
    const ctx = context(world, p, 0, now, []);
    for (const ability of Object.values(abilitiesFor(p))) ability.expire(ctx);
    if (p.ultimateUntil && p.ultimateUntil <= now) p.ultimateUntil = 0;
  }
}
export function stepAbilities(world: CombatWorld, dt: number, now: number, hits: Hits) {
  for (const p of world.players) {
    if (!p.alive) continue;
    const abilities = abilitiesFor(p),
      ctx = context(world, p, dt, now, hits);
    if (p.connected !== false && !(p.ultimateUntil > now))
      p.ultCharge = Math.min(ULTIMATE.max, (p.ultCharge ?? 0) + ULTIMATE.passivePerSecond * dt);
    const requested = {
      skill: (p.input?.skillSeq ?? 0) > (p.lastSkillSeq ?? 0),
      ult: (p.input?.ultSeq ?? 0) > (p.lastUltSeq ?? 0),
    };
    p.lastSkillSeq = Math.max(p.lastSkillSeq ?? 0, p.input?.skillSeq ?? 0);
    p.lastUltSeq = Math.max(p.lastUltSeq ?? 0, p.input?.ultSeq ?? 0);
    if (p.stunUntil > now) {
      interruptAbilities(world, p, now, hits);
      continue;
    }
    for (const slot of slots) {
      const ability = abilities[slot];
      if (!requested[slot] || p.connected === false) continue;
      if (slot === 'skill' && ability.canStop && p.charge) {
        ability.stop(ctx);
        continue;
      }
      if (!ability.ready(p, now, slot) || !ability.canCast(ctx)) continue;
      if (slot === 'skill') {
        p.skillReadyAt = now + ability.cooldown;
        p.actionLockUntil = now + 300;
      } else {
        p.ultCharge = 0;
        p.actionLockUntil = now + 350;
      }
      revealAction(world, p, now);
      ability.cast(ctx);
    }
    for (const ability of Object.values(abilities)) ability.update(ctx);
  }
  // Returning projectiles advance after actor updates, including dead owners.
  for (const p of world.players) {
    const ctx = context(world, p, dt, now, hits);
    for (const ability of Object.values(abilitiesFor(p))) ability.updateProjectiles(ctx);
  }
  world.axeThrows = world.axeThrows.filter((shot) =>
    world.players.some((p) => p.id === shot.ownerId),
  );
}
