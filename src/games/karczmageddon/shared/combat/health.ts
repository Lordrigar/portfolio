import { pickupSystem } from '../pickups/PickupSystem.ts';
import { awardUltimatePoints } from './ultimate-points.ts';
import { characterFor } from '../characters/catalog.ts';
import type { AbilityContext, CombatWorld, Player } from '../types/contracts.ts';
import { DAMAGE_REVEAL_MS } from '../world/visibility.mjs';
export function hitPlayer(
  world: CombatWorld,
  p: Player,
  amount: number,
  ownerId: string,
  now: number,
  ultimate = false,
) {
  if (!p.alive || p.leap || !Number.isFinite(amount) || amount <= 0) return;
  const attacker = world.players.find((item) => item.id === ownerId);
  if (attacker) amount *= pickupSystem.damageMultiplier(attacker, now);
  const incoming = amount,
    healthBefore = p.hp,
    shieldBefore = p.shield ?? 0;
  for (const ability of Object.values(characterFor(p.character).abilities))
    amount *= ability.damageMultiplier(p);
  const absorbed = Math.min(p.shield ?? 0, amount);
  p.shield = (p.shield ?? 0) - absorbed;
  const damage = Math.min(p.hp, amount - absorbed);
  p.hp = Math.max(0, p.hp - damage);
  p.lastHitAt = now;
  p.lastDamagedBy = ownerId;
  const owner = world.players.find((item) => item.id === ownerId);
  if (owner && owner.team !== p.team && absorbed + damage > 0)
    p.damageRevealUntil = Math.max(p.damageRevealUntil ?? 0, now + DAMAGE_REVEAL_MS);
  if (owner && owner.team !== p.team) {
    if (!ultimate) awardUltimatePoints(owner, 'damageDealt', damage, now);
    // Credit actual shield absorption and HP/shield loss avoided by reduction.
    // Capping the threat excludes damage that would only have been overkill.
    const budget = healthBefore + shieldBefore;
    const reduced = Math.max(0, Math.min(incoming, budget) - Math.min(amount, budget));
    awardUltimatePoints(p, 'damageBlocked', reduced + absorbed, now);
  }
  if (p.hp <= 0) {
    p.alive = false;
    p.pickupEffects = [];
    p.vx = p.vz = 0;
    const ctx: AbilityContext = { world, actor: p, now, dt: 0, hits: [], interrupt: () => {} };
    for (const ability of Object.values(characterFor(p.character).abilities)) ability.onDeath(ctx);
  }
}
