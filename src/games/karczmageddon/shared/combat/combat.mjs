import { pickupSystem } from '../pickups/PickupSystem.ts';
import { applyProjectileImpact } from './projectile-impact.mjs';
import { mapFor } from '../world/map.mjs';
import { revealAction } from '../world/visibility.mjs';
import { primaryAim, primaryStats } from '../attacks/primary-aim.mjs';
import { POISON } from '../index.ts';
export { POISON } from '../index.ts';
export { segmentBox, segmentCircle, lineOfSight } from '../physics/queries.mjs';
import { segmentBox, segmentCircle, lineOfSight } from '../physics/queries.mjs';
import { stepAbilities, expireAbilities } from './ability-engine.ts';
import { hitPlayer } from './health.ts';
import { healArea } from '../abilities/effects.ts';
export function stepCombat(world, dt, now) {
  const { arena: ARENA, cover: COVER } = mapFor(world);
  world.projectiles ??= [];
  world.zones ??= [];
  world.counter ??= 0;
  world.zones = world.zones.filter((zone) => zone.expiresAt > now);
  world.reveals = (world.reveals ?? []).filter((area) => area.expiresAt > now);
  pickupSystem.step(world, now);
  expireAbilities(world, now);
  const hits = [];
  stepAbilities(world, dt, now, hits);
  for (const p of world.players) {
    const released = (p.input?.fireSeq ?? 0) > (p.lastFireSeq ?? 0);
    p.lastFireSeq = Math.max(p.lastFireSeq ?? 0, p.input?.fireSeq ?? 0);
    if (
      !p.alive ||
      p.connected === false ||
      p.stunUntil > now ||
      p.charge ||
      p.leap ||
      p.lecture ||
      p.actionLockUntil > now
    )
      continue;
    const attack = primaryStats(p);
    if ((!p.input?.attack && !released) || now < (p.nextAttackAt ?? 0)) continue;
    const intent = released
      ? {
          aimX: p.input.fireAimX,
          aimZ: p.input.fireAimZ,
          targetX: p.input.fireTargetX,
          targetZ: p.input.fireTargetZ,
        }
      : p.input;
    const aim = primaryAim(p, intent, attack);
    p.attackAimX = aim.aimX;
    p.attackAimZ = aim.aimZ;
    attack.execute(world, p, aim, hits);
    revealAction(world, p, now);
    p.nextAttackAt = now + attack.cooldown;
    p.attackAt = now;
    p.attackSeq = (p.attackSeq ?? 0) + 1;
  }

  const survivors = [];
  for (const shot of world.projectiles) {
    const speed = Math.hypot(shot.vx, shot.vz),
      distance = Math.min(speed * dt, shot.remaining);
    const end = {
      x: shot.x + (shot.vx / speed) * distance,
      z: shot.z + (shot.vz / speed) * distance,
    };
    let first = 1,
      collided = false,
      victim = null;
    for (const rect of COVER) {
      const at = segmentBox(shot, end, rect, 0.12);
      if (at !== null && at <= first) {
        first = at;
        collided = true;
        victim = null;
      }
    }
    for (const p of world.players) {
      if (shot.healing || p.team === shot.team || !p.alive || shot.hitIds?.includes(p.id)) continue;
      const at = segmentCircle(shot, end, p, ARENA.playerRadius + 0.12);
      if (at !== null && (at < first || (!collided && at === first))) {
        if (shot.piercing) {
          shot.hitIds.push(p.id);
          hits.push([p, shot.damage, shot.ownerId, shot.ultimate]);
        } else {
          first = at;
          collided = true;
          victim = p;
        }
      }
    }
    shot.x += (end.x - shot.x) * first;
    shot.z += (end.z - shot.z) * first;
    shot.remaining -= distance * first;
    const out = Math.abs(shot.x) >= ARENA.width / 2 || Math.abs(shot.z) >= ARENA.depth / 2;
    if (victim) hits.push([victim, shot.damage, shot.ownerId, shot.ultimate]);
    if (collided || shot.remaining <= 1e-6 || out) {
      applyProjectileImpact(world, shot, now);
      if (shot.healing) healArea(world, shot, shot, now, shot.healing);
    } else survivors.push(shot);
  }
  world.projectiles = survivors;
  for (const p of world.players) {
    if (!p.alive || p.leap) continue;
    let inMist = false,
      buildupMs = Infinity,
      slowMs = 0;
    p.poisonRates ??= new Map();
    p.poisonSources ??= new Map();
    for (const zone of world.zones) {
      if (
        zone.team === p.team ||
        Math.hypot(p.x - zone.x, p.z - zone.z) > zone.radius + ARENA.playerRadius * 0.5 ||
        !lineOfSight(zone, p)
      )
        continue;
      p.poisonSources.set(zone.ownerId, now + POISON.linger);
      p.poisonRates.set(zone.ownerId, zone.dps ?? POISON.dps);
      if (zone.kind === 'mist') {
        inMist = true;
        buildupMs = Math.min(buildupMs, zone.buildupMs);
        slowMs = Math.max(slowMs, zone.slowMs);
      } else p.slowUntil = now + 200;
    }
    p.mistExposure = inMist ? (p.mistExposure ?? 0) + dt * 1000 : 0;
    if (p.mistExposure >= buildupMs) p.slowUntil = now + slowMs;
    p.poisonUntil = 0;
    for (const [ownerId, until] of p.poisonSources) {
      if (until <= now) {
        p.poisonSources.delete(ownerId);
        p.poisonRates.delete(ownerId);
        continue;
      }
      p.poisonUntil = Math.max(p.poisonUntil, until);
      hits.push([p, (p.poisonRates.get(ownerId) ?? POISON.dps) * dt, ownerId]);
    }
  }
  // Resolve damage after generating every attack so same-tick trades are possible.
  for (const [p, amount, ownerId, ultimate] of hits)
    hitPlayer(world, p, amount, ownerId, now, ultimate);
}
