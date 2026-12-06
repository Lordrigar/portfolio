import { abilityTarget } from './ability-aim.mjs';
import { KITS, ULTIMATE } from './fighters.mjs';
import { ARENA } from './map.mjs';
import { resolvePosition } from './movement.mjs';
import { lineOfSight, segmentCircle } from './queries.mjs';
import { revealAction, DAMAGE_REVEAL_MS } from './visibility.mjs';
export function animate(p, name, now) { p.actionName = name; p.actionAt = now; p.actionSeq = (p.actionSeq ?? 0) + 1; }
export function addEffect(world, kind, p, radius, now, duration = 500) {
  world.effects ??= []; world.effects.push({ id: ++world.counter, kind, x: p.x, z: p.z, aimX: p.aimX, aimZ: p.aimZ, radius, createdAt:now, expiresAt: now + duration });
  if (world.effects.length > 64) world.effects.shift();
}
export function hitPlayer(world, p, amount, ownerId, now, ultimate = false) {
  if (!p.alive || p.leap || !Number.isFinite(amount) || amount<=0) return;
  if (p.charge) amount *= 1 - KITS.krecik.reduction;
  const absorbed = Math.min(p.shield ?? 0, amount); p.shield = (p.shield ?? 0) - absorbed;
  const damage = Math.min(p.hp, amount - absorbed);
  p.hp = Math.max(0, p.hp - damage); p.lastHitAt = now; p.lastDamagedBy = ownerId;
  const owner = world.players.find(item => item.id === ownerId);
  // Damage reveals only the struck actor, including shield hits and poison ticks.
  if(owner&&owner.team!==p.team&&absorbed+damage>0)p.damageRevealUntil=Math.max(p.damageRevealUntil??0,now+DAMAGE_REVEAL_MS);
  if (owner?.alive && owner.team !== p.team && !ultimate && !(owner.ultimateUntil > now)) owner.ultCharge = Math.min(ULTIMATE.max, (owner.ultCharge ?? 0) + damage * ULTIMATE.perHealthDamage);
  if (p.hp <= 0) { p.alive = false; p.vx = p.vz = 0; p.charge = p.leap = p.lecture = null; p.trailUntil = 0; }
}
export function healArea(world, target, owner, now) {
  const kit = KITS.fox;
  for (const ally of world.players) if (ally.team === owner.team && ally.alive && Math.hypot(ally.x - target.x, ally.z - target.z) <= kit.healRadius && lineOfSight(target, ally)) {
    ally.hp = Math.min(ally.maxHp, ally.hp + kit.heal);
    ally.poisonSources?.clear(); ally.poisonUntil = ally.slowUntil = 0;
  }
  addEffect(world, 'heal', target, kit.healRadius, now);
}
const targetFor=(p,range)=>abilityTarget(p,p.input??{},range);
function radial(world, p, radius, damage, hits, ultimate = false) {
  for (const enemy of world.players) if (enemy.alive && enemy.team !== p.team && Math.hypot(enemy.x - p.x, enemy.z - p.z) <= radius + ARENA.playerRadius && lineOfSight(p, enemy)) hits.push([enemy, damage, p.id, ultimate]);
}
function stopCharge(world, p, now, hits, stomp = true) {
  p.charge = null; p.vx = p.vz = 0;
  if (!stomp) return;
  animate(p, 'ChargeStopStomp', now); p.actionLockUntil = now + 250;
  radial(world, p, KITS.krecik.stompRadius, KITS.krecik.stomp, hits); addEffect(world, 'stomp', p, KITS.krecik.stompRadius, now); revealAction(world, p, now);
}
export function expireAbilities(world, now) {
  world.effects = (world.effects ?? []).filter(effect => effect.expiresAt > now);
  world.axeThrows ??= [];
  for (const p of world.players) {
    if (p.shieldUntil <= now) p.shield = 0;
    if (p.echoUntil <= now) p.echoSwings = 0;
    if (p.ultimateUntil && p.ultimateUntil <= now) { p.ultimateUntil = 0; if (p.character === 'fox' && p.alive) animate(p, 'UltimateEnd', now); }
  }
}
export function stepAbilities(world, dt, now, hits) {
  for (const p of world.players) {
    const kit = KITS[p.character];
    if (!p.alive) continue;
    if (p.connected !== false && !(p.ultimateUntil > now)) p.ultCharge = Math.min(100, (p.ultCharge ?? 0) + ULTIMATE.passivePerSecond * dt);
    if (p.stunUntil > now) { p.lastSkillSeq = Math.max(p.lastSkillSeq ?? 0, p.input?.skillSeq ?? 0); p.lastUltSeq = Math.max(p.lastUltSeq ?? 0, p.input?.ultSeq ?? 0); if (p.charge) stopCharge(world, p, now, hits, false); p.leap = p.lecture = null; continue; }
    const skill = (p.input?.skillSeq ?? 0) > (p.lastSkillSeq ?? 0);
    const ult = (p.input?.ultSeq ?? 0) > (p.lastUltSeq ?? 0);
    p.lastSkillSeq = Math.max(p.lastSkillSeq ?? 0, p.input?.skillSeq ?? 0);
    p.lastUltSeq = Math.max(p.lastUltSeq ?? 0, p.input?.ultSeq ?? 0);
    if (p.connected !== false && skill && p.charge) stopCharge(world, p, now, hits);
    else if (p.connected !== false && skill && now >= (p.skillReadyAt ?? 0) && !p.leap && !p.lecture && now >= (p.actionLockUntil ?? 0) && (p.character !== 'janosik' || (!p.axeAway && lineOfSight(p,targetFor(p,kit.range))))) {
      p.skillReadyAt = now + kit.cooldown; p.actionLockUntil = now + 300; revealAction(world, p, now);
      if (p.character === 'fox') {
        animate(p, 'SkillToast', now); const target = targetFor(p, kit.range), distance = Math.hypot(target.x-p.x,target.z-p.z);
        if (distance < 0.2) healArea(world, target, p, now);
        else world.projectiles.push({ id: ++world.counter, ownerId: p.id, team: p.team, kind: 'restorative', x: p.x, z: p.z, vx: (target.x-p.x)/distance*12, vz:(target.z-p.z)/distance*12, remaining:distance, damage:0 });
      } else if (p.character === 'krecik') {
        animate(p, 'ChargeStart', now); p.charge = { dx:p.aimX, dz:p.aimZ, startsAt:now+150, endsAt:now+kit.chargeMs+150, hitIds:[] };
      } else if (p.character === 'janosik') {
        animate(p, 'SkillThrow', now); const target = targetFor(p, kit.range);
        if (lineOfSight(p,target)) { p.axeAway = true; world.axeThrows.push({ id:++world.counter, ownerId:p.id, team:p.team, x:p.x, z:p.z, targetX:target.x, targetZ:target.z, phase:'out', hitIds:[], pauseUntil:0, expiresAt:now+4000 }); }

      } else { animate(p,'SkillMistStart',now); p.trailUntil = now+kit.duration; p.nextTrailAt = now; }
    }
    if (p.connected !== false && ult && (p.ultCharge ?? 0) >= 100 && !p.charge && !p.leap && !p.lecture && !(p.ultimateUntil > now) && now >= (p.actionLockUntil ?? 0)) {
      p.ultCharge = 0; revealAction(world,p,now); p.actionLockUntil=now+350;
      if (p.character === 'fox') {
        animate(p,'UltimateDrink',now); p.ultimateUntil=now+kit.duration;
        for (const ally of world.players) if (ally.team===p.team && ally.alive && Math.hypot(ally.x-p.x,ally.z-p.z)<=kit.allyRange && lineOfSight(p,ally)) { ally.shield=Math.max(ally.shield??0, ally===p?kit.shield:kit.allyShield); ally.shieldUntil=now+kit.duration; }
        addEffect(world,'shield',p,kit.allyRange,now);
      } else if (p.character==='krecik') {
        const target=targetFor(p,kit.range); animate(p,'UltimateTakeoff',now);
        p.leap={fromX:p.x,fromZ:p.z,x:target.x,z:target.z,startsAt:now,endsAt:now+kit.flightMs}; p.ultimateUntil=now+kit.flightMs+500;
        addEffect(world,'landing',target,kit.slamRadius,now,kit.flightMs);
      } else if (p.character==='janosik') {
        animate(p,'UltimateActivate',now); p.echoSwings=kit.echoSwings; p.echoUntil=p.ultimateUntil=now+kit.duration;
      } else {
        animate(p,'UltimateWindup',now); p.lecture={at:now+kit.windupMs,dx:p.aimX,dz:p.aimZ}; p.ultimateUntil=now+kit.windupMs+kit.stunMs;
        addEffect(world,'lecture-windup',p,kit.range,now,kit.windupMs);
      }
    }
    if (p.charge) {
      const charge=p.charge;
      if (now>=charge.endsAt) stopCharge(world,p,now,hits);
      else if (now>=charge.startsAt) {
        if (p.actionName!=='ChargeLoop') animate(p,'ChargeLoop',now);
        const start={x:p.x,z:p.z}, step=KITS.krecik.chargeSpeed*dt;
        const end=resolvePosition(p.x+charge.dx*step,p.z+charge.dz*step);
        Object.assign(p,end,{vx:charge.dx*KITS.krecik.chargeSpeed,vz:charge.dz*KITS.krecik.chargeSpeed});
        for (const enemy of world.players) if (enemy.alive && enemy.team!==p.team && !charge.hitIds.includes(enemy.id) && segmentCircle(start,end,enemy,ARENA.playerRadius*2)!==null && lineOfSight(start,enemy)) {
          charge.hitIds.push(enemy.id); const sign=(enemy.x-p.x)*(-charge.dz)+(enemy.z-p.z)*charge.dx>=0?1:-1;
          for(let i=0;i<8;i++) Object.assign(enemy,resolvePosition(enemy.x-charge.dz*sign*0.2,enemy.z+charge.dx*sign*0.2)); hits.push([enemy,KITS.krecik.contactDamage,p.id]);
        }
        if (Math.hypot(end.x-start.x,end.z-start.z)<step*0.7) stopCharge(world,p,now,hits);
      }
    }
    if (p.leap) {
      const leap=p.leap, alpha=Math.min(1,(now-leap.startsAt)/(leap.endsAt-leap.startsAt));
      p.x=leap.fromX+(leap.x-leap.fromX)*alpha; p.z=leap.fromZ+(leap.z-leap.fromZ)*alpha;
      p.vx=p.vz=0;
      if (alpha>=1) { p.leap=null; animate(p,'UltimateLand',now); p.actionLockUntil=now+400; radial(world,p,kit.slamRadius,kit.slam,hits,true); addEffect(world,'slam',p,kit.slamRadius,now,650); revealAction(world,p,now); }
      else if (alpha>0.3 && p.actionName!=='UltimateAir') animate(p,'UltimateAir',now);
    }
    if (p.lecture && now>=p.lecture.at) {
      const lecture=p.lecture; p.lecture=null; p.aimX=lecture.dx; p.aimZ=lecture.dz; animate(p,'UltimateLecture',now); p.actionLockUntil=now+650;
      addEffect(world,'lecture',p,kit.range,now,650);
      for (const enemy of world.players) {
        const dx=enemy.x-p.x,dz=enemy.z-p.z,d=Math.hypot(dx,dz);
        if (enemy.team!==p.team && enemy.alive && !enemy.leap && d<=kit.range && (d<0.001||(dx*lecture.dx+dz*lecture.dz)/d>=Math.cos(kit.cone*Math.PI/360)) && lineOfSight(p,enemy)) {
          enemy.stunUntil=now+kit.stunMs; enemy.vx=enemy.vz=0;
          if(enemy.charge) stopCharge(world,enemy,now,hits,false);
        }
      }
    }
    if (p.trailUntil>now && now>=(p.nextTrailAt??0)) {
      p.nextTrailAt=now+200;
      world.zones.push({id:++world.counter,kind:'mist',x:p.x,z:p.z,radius:kit.mistRadius,ownerId:p.id,team:p.team,expiresAt:now+kit.trailMs});
      if(world.zones.length>64)world.zones.shift();
      revealAction(world,p,now);
    }
  }
  const throws=[];
  for (const axe of world.axeThrows) {
    const owner=world.players.find(p=>p.id===axe.ownerId);
    if (!owner || now>=axe.expiresAt) { if(owner)owner.axeAway=false; continue; }
    if (now >= (owner.nextAxeRevealAt ?? 0)) { revealAction(world,owner,now); owner.nextAxeRevealAt=now+200; }
    if (axe.phase==='pause') { if(now<axe.pauseUntil){throws.push(axe);continue;} axe.phase='return';axe.hitIds=[]; }
    const target=axe.phase==='out'?{x:axe.targetX,z:axe.targetZ}:owner;
    const dx=target.x-axe.x,dz=target.z-axe.z,distance=Math.hypot(dx,dz),step=Math.min(distance,14*dt);
    const end={x:axe.x+(distance?dx/distance*step:0),z:axe.z+(distance?dz/distance*step:0)};
    for (const enemy of world.players) if (enemy.alive&&enemy.team!==axe.team&&!axe.hitIds.includes(enemy.id)&&segmentCircle(axe,end,enemy,ARENA.playerRadius+0.25)!==null&&lineOfSight(axe,enemy)) { axe.hitIds.push(enemy.id);hits.push([enemy,axe.phase==='out'?KITS.janosik.throwDamage:KITS.janosik.returnDamage,owner.id]); }
    Object.assign(axe,end);
    if(distance<=step+0.001){ if(axe.phase==='out'){axe.phase='pause';axe.pauseUntil=now+250;addEffect(world,'axe-impact',axe,KITS.janosik.impactRadius,now);radial(world,{...axe,id:owner.id},KITS.janosik.impactRadius,KITS.janosik.impactDamage,hits);} else {owner.axeAway=false;animate(owner,'CatchAxe',now);addEffect(world,'axe-catch',owner,.6,now,350);continue;} }
    throws.push(axe);
  }
  world.axeThrows=throws;
}
