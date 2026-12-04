import { COVER, ARENA } from './map.mjs';
import { revealAction } from './visibility.mjs';
import { FIGHTERS, KITS } from './fighters.mjs';
export const POISON = { radius: 1.35, lifetime: 2600, linger: 1100, dps: 8, slow: 0.15 };
export { segmentBox, segmentCircle, lineOfSight } from './queries.mjs';
import { segmentBox, segmentCircle, lineOfSight } from './queries.mjs';
import { stepAbilities, hitPlayer, expireAbilities, healArea } from './skills.mjs';
function addPuddle(world, shot, now) {
  world.zones.push({ id: ++world.counter, x: shot.x, z: shot.z, radius: POISON.radius, ownerId: shot.ownerId, team: shot.team, expiresAt: now + POISON.lifetime });
  if (world.zones.length > 12) world.zones.shift();
}
export function stepCombat(world, dt, now) {
  world.projectiles ??= []; world.zones ??= []; world.counter ??= 0;
  world.zones = world.zones.filter(zone => zone.expiresAt > now);
  world.reveals = (world.reveals ?? []).filter(area => area.expiresAt > now);
  expireAbilities(world, now);
  const hits = [];
  stepAbilities(world, dt, now, hits);
  for (const p of world.players) {
    if (!p.alive || p.connected === false || p.stunUntil > now || p.charge || p.leap || p.lecture || p.actionLockUntil > now) continue;
    const attack = p.character === 'janosik' && p.axeAway ? { ...FIGHTERS.janosik.attack, damage: KITS.janosik.fistDamage, range: 1.35, cooldown: 480 } : FIGHTERS[p.character].attack;
    if (!p.input?.attack || now < (p.nextAttackAt ?? 0)) continue;
    const echo = p.character === 'janosik' && !p.axeAway && p.echoSwings > 0;
    p.attackName = p.axeAway ? 'AttackFist' : echo ? 'AttackEcho' : { fox:'AttackBottle', krecik:'AttackHammer', janosik: p.attackSeq % 2 ? 'AttackAxeB' : 'AttackAxeA', 'gypsy-king':'AttackCoin' }[p.character];
    if (echo) {
      p.echoSwings--;
      world.projectiles.push({ id:++world.counter,ownerId:p.id,team:p.team,kind:'echo',x:p.x,z:p.z,vx:p.aimX*12,vz:p.aimZ*12,remaining:KITS.janosik.echoRange,damage:KITS.janosik.echoDamage,hitIds:[],ultimate:true });
    }
    revealAction(world, p, now);
    p.nextAttackAt = now + attack.cooldown; p.attackAt = now; p.attackSeq = (p.attackSeq ?? 0) + 1;
    if (attack.kind === 'melee') {
      for (const enemy of world.players) {
        if (enemy.team === p.team || !enemy.alive) continue;
        const dx = enemy.x - p.x, dz = enemy.z - p.z, distance = Math.hypot(dx, dz);
        if (distance <= attack.range + ARENA.playerRadius && (distance < 1e-8 || (dx * p.aimX + dz * p.aimZ) / distance >= Math.cos(attack.arc / 2 * Math.PI / 180)) && lineOfSight(p, enemy)) hits.push([enemy, attack.damage, p.id, echo]);
      }
    } else if (world.projectiles.length < 64) {
      let dx = p.aimX, dz = p.aimZ, range = attack.range;
      if (attack.kind === 'bottle' && Number.isFinite(p.input.targetX) && Number.isFinite(p.input.targetZ)) {
        const targetDx = p.input.targetX-p.x, targetDz = p.input.targetZ-p.z;
        range = Math.min(attack.range,Math.hypot(targetDx,targetDz));
        // Normalize before multiplying: finite extreme targets must not overflow
        // into NaN, and range clamping must preserve the cursor's direction.
        const scale = Math.max(Math.abs(targetDx),Math.abs(targetDz));
        if (scale > 1e-6) {
          const length = Math.hypot(targetDx/scale,targetDz/scale);
          dx=targetDx/scale/length; dz=targetDz/scale/length;
        }
      }
      world.projectiles.push({ id: ++world.counter, ownerId: p.id, team: p.team, kind: attack.kind, x: p.x, z: p.z, vx: dx * attack.speed, vz: dz * attack.speed, remaining: range, damage: attack.damage });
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
      if (shot.kind === 'restorative' || p.team === shot.team || !p.alive || shot.hitIds?.includes(p.id)) continue;
      const at = segmentCircle(shot, end, p, ARENA.playerRadius + 0.12);
      if (at !== null && (at < first || (!collided && at === first))) {
        if (shot.kind === 'echo') { shot.hitIds.push(p.id); hits.push([p, shot.damage, shot.ownerId, true]); }
        else { first = at; collided = true; victim = p; }
      }
    }
    shot.x += (end.x - shot.x) * first; shot.z += (end.z - shot.z) * first;
    shot.remaining -= distance * first;
    const out = Math.abs(shot.x) >= ARENA.width / 2 || Math.abs(shot.z) >= ARENA.depth / 2;
    if (victim) hits.push([victim, shot.damage, shot.ownerId, shot.ultimate]);
    if (collided || shot.remaining <= 1e-6 || out) {
      if (shot.kind === 'bottle') addPuddle(world, shot, now);
      if (shot.kind === 'restorative') healArea(world, shot, shot, now);
    } else survivors.push(shot);
  }
  world.projectiles = survivors;
  for (const p of world.players) {
    if (!p.alive || p.leap) continue;
    let inMist = false;
    p.poisonRates ??= new Map();
    p.poisonSources ??= new Map();
    for (const zone of world.zones) {
      if (zone.team === p.team || Math.hypot(p.x - zone.x, p.z - zone.z) > zone.radius + ARENA.playerRadius * 0.5 || !lineOfSight(zone, p)) continue;
      p.poisonSources.set(zone.ownerId, now + POISON.linger);
      p.poisonRates.set(zone.ownerId, zone.kind === 'mist' ? KITS['gypsy-king'].trailDps : POISON.dps);
      if (zone.kind === 'mist') inMist = true; else p.slowUntil = now + 200;
    }
    p.mistExposure = inMist ? (p.mistExposure ?? 0) + dt * 1000 : 0;
    if (p.mistExposure >= KITS['gypsy-king'].buildupMs) p.slowUntil = now + 400;
    p.poisonUntil = 0;
    for (const [ownerId, until] of p.poisonSources) {
      if (until <= now) { p.poisonSources.delete(ownerId); p.poisonRates.delete(ownerId); continue; }
      p.poisonUntil = Math.max(p.poisonUntil, until);
      hits.push([p, (p.poisonRates.get(ownerId) ?? POISON.dps) * dt, ownerId]);
    }
  }
  // Resolve damage after generating every attack so same-tick trades are possible.
  for (const [p, amount, ownerId, ultimate] of hits) hitPlayer(world, p, amount, ownerId, now, ultimate);
}
