import { COVER, ARENA } from './map.mjs';
import { revealAction } from './visibility.mjs';
import { FIGHTERS } from './fighters.mjs';
export const POISON = { radius: 1.35, lifetime: 2600, linger: 1100, dps: 8, slow: 0.15 };
export function segmentBox(a, b, rect, padding = 0) {
  let enter = 0, exit = 1;
  for (const [axis, size] of [['x', 'w'], ['z', 'd']]) {
    const min = rect[axis] - rect[size] / 2 - padding, max = rect[axis] + rect[size] / 2 + padding;
    const delta = b[axis] - a[axis];
    if (Math.abs(delta) < 1e-10) { if (a[axis] < min || a[axis] > max) return null; continue; }
    let t1 = (min - a[axis]) / delta, t2 = (max - a[axis]) / delta;
    if (t1 > t2) [t1, t2] = [t2, t1];
    enter = Math.max(enter, t1); exit = Math.min(exit, t2);
    if (enter > exit) return null;
  }
  return enter;
}
export function segmentCircle(a, b, center, radius) {
  const dx = b.x - a.x, dz = b.z - a.z, ox = a.x - center.x, oz = a.z - center.z;
  const c = ox * ox + oz * oz - radius * radius;
  if (c <= 0) return 0;
  const length = dx * dx + dz * dz;
  if (length < 1e-10) return null;
  const q = ox * dx + oz * dz, discriminant = q * q - length * c;
  if (discriminant < 0) return null;
  const t = (-q - Math.sqrt(discriminant)) / length;
  return t >= 0 && t <= 1 ? t : null;
}
export function lineOfSight(a, b) { return !COVER.some(rect => segmentBox(a, b, rect) !== null); }
function addPuddle(world, shot, now) {
  world.zones.push({ id: ++world.counter, x: shot.x, z: shot.z, radius: POISON.radius, ownerId: shot.ownerId, team: shot.team, expiresAt: now + POISON.lifetime });
  if (world.zones.length > 12) world.zones.shift();
}
export function stepCombat(world, dt, now) {
  world.projectiles ??= []; world.zones ??= []; world.counter ??= 0;
  world.zones = world.zones.filter(zone => zone.expiresAt > now);
  world.reveals = (world.reveals ?? []).filter(area => area.expiresAt > now);
  const hits = [];
  for (const p of world.players) {
    if (!p.alive || p.connected === false) continue;
    const attack = FIGHTERS[p.character].attack;
    if (!p.input?.attack || now < (p.nextAttackAt ?? 0)) continue;
    revealAction(world, p, now);
    p.nextAttackAt = now + attack.cooldown; p.attackAt = now; p.attackSeq = (p.attackSeq ?? 0) + 1;
    if (attack.kind === 'melee') {
      for (const enemy of world.players) {
        if (enemy.team === p.team || !enemy.alive) continue;
        const dx = enemy.x - p.x, dz = enemy.z - p.z, distance = Math.hypot(dx, dz);
        if (distance <= attack.range + ARENA.playerRadius && (distance < 1e-8 || (dx * p.aimX + dz * p.aimZ) / distance >= Math.cos(attack.arc / 2 * Math.PI / 180)) && lineOfSight(p, enemy)) hits.push([enemy, attack.damage, p.id]);
      }
    } else if (world.projectiles.length < 64) {
      world.projectiles.push({ id: ++world.counter, ownerId: p.id, team: p.team, kind: attack.kind, x: p.x, z: p.z, vx: p.aimX * attack.speed, vz: p.aimZ * attack.speed, remaining: attack.range, damage: attack.damage });
    }
  }
  const survivors = [];
  for (const shot of world.projectiles) {
    const speed = Math.hypot(shot.vx, shot.vz), distance = Math.min(speed * dt, shot.remaining);
    const end = { x: shot.x + shot.vx / speed * distance, z: shot.z + shot.vz / speed * distance };
    let first = 1, collided = false, victim = null;
    for (const rect of COVER) {
      const at = segmentBox(shot, end, rect, 0.12);
      if (at !== null && at <= first) { first = at; collided = true; victim = null; }
    }
    for (const p of world.players) {
      if (p.team === shot.team || !p.alive) continue;
      const at = segmentCircle(shot, end, p, ARENA.playerRadius + 0.12);
      if (at !== null && (at < first || (!collided && at === first))) { first = at; collided = true; victim = p; }
    }
    shot.x += (end.x - shot.x) * first; shot.z += (end.z - shot.z) * first;
    shot.remaining -= distance * first;
    const out = Math.abs(shot.x) >= ARENA.width / 2 || Math.abs(shot.z) >= ARENA.depth / 2;
    if (victim) hits.push([victim, shot.damage, shot.ownerId]);
    if (collided || shot.remaining <= 1e-6 || out) {
      if (shot.kind === 'bottle') addPuddle(world, shot, now);
    } else survivors.push(shot);
  }
  world.projectiles = survivors;
  for (const p of world.players) {
    if (!p.alive) continue;
    p.poisonSources ??= new Map();
    for (const zone of world.zones) {
      if (zone.team === p.team || Math.hypot(p.x - zone.x, p.z - zone.z) > zone.radius + ARENA.playerRadius * 0.5 || !lineOfSight(zone, p)) continue;
      p.poisonSources.set(zone.ownerId, now + POISON.linger);
      p.slowUntil = now + 200;
    }
    p.poisonUntil = 0;
    for (const [ownerId, until] of p.poisonSources) {
      if (until <= now) { p.poisonSources.delete(ownerId); continue; }
      p.poisonUntil = Math.max(p.poisonUntil, until);
      hits.push([p, POISON.dps * dt, ownerId]);
    }
  }
  // Resolve damage after generating every attack so same-tick trades are possible.
  for (const [p, amount, ownerId] of hits) {
    if (!p.alive) continue;
    p.hp = Math.max(0, p.hp - amount); p.lastHitAt = now; p.lastDamagedBy = ownerId;
    if (p.hp <= 0) { p.alive = false; p.vx = p.vz = 0; }
  }
}
