import { BaseAbility } from './BaseAbility.ts';
import type { AbilityContext, Input, Player, Preview } from '../core/contracts.ts';
import { lineOfSight } from '../queries.mjs';
import { revealAction } from '../visibility.mjs';
import { addEffect } from './effects.ts';
export class PoisonTrailAbility extends BaseAbility<{duration:number;mistRadius:number;trailMs:number;trailDps:number;buildupMs:number;slowMs:number}>{
  readonly type='poisonTrail';
  cast({actor:p,now}:AbilityContext){this.animate(p,'SkillMistStart',now);p.trailUntil=now+this.params.duration;p.nextTrailAt=now;}
  override reset(p:Player){p.trailUntil=p.nextTrailAt=0;}
  override onDeath({actor:p}:AbilityContext){p.trailUntil=0;}
  override update({actor:p,world,now}:AbilityContext){if(!(p.trailUntil>now&&now>=(p.nextTrailAt??0)))return;p.nextTrailAt=now+200;world.zones.push({id:++world.counter,kind:'mist',x:p.x,z:p.z,radius:this.params.mistRadius,ownerId:p.id,team:p.team as 0|1,expiresAt:now+this.params.trailMs,dps:this.params.trailDps,buildupMs:this.params.buildupMs,slowMs:this.params.slowMs});if(world.zones.length>64)world.zones.shift();revealAction(world,p,now);}
  preview(p:Player,input:Input):Preview{return {yaw:Math.atan2(input.aimX??p.aimX,input.aimZ??p.aimZ),color:'#c39ae3',area:{...p,radius:this.params.mistRadius}};}
}
export class ConeStunAbility extends BaseAbility<{range:number;windupMs:number;stunMs:number;cone:number}>{
  readonly type='coneStun';
  override snapshot(p:Player){return {lecture:Boolean(p.lecture)};}
  cast({actor:p,world,now}:AbilityContext){this.animate(p,'UltimateWindup',now);p.lecture={at:now+this.params.windupMs,dx:p.aimX,dz:p.aimZ};p.ultimateUntil=now+this.params.windupMs+this.params.stunMs;addEffect(world,'lecture-windup',p,this.params.range,now,this.params.windupMs);}
  override reset(p:Player){p.lecture=null;}
  override interrupt({actor:p}:AbilityContext){p.lecture=null;}
  override update({actor:p,world,now,interrupt}:AbilityContext){
    if(!p.lecture||now<p.lecture.at)return;const lecture=p.lecture;p.lecture=null;p.aimX=lecture.dx;p.aimZ=lecture.dz;this.animate(p,'UltimateLecture',now);p.actionLockUntil=now+650;addEffect(world,'lecture',p,this.params.range,now,650);
    for(const enemy of world.players){const dx=enemy.x-p.x,dz=enemy.z-p.z,d=Math.hypot(dx,dz);if(enemy.team!==p.team&&enemy.alive&&!enemy.leap&&d<=this.params.range&&(d<.001||(dx*lecture.dx+dz*lecture.dz)/d>=Math.cos(this.params.cone*Math.PI/360))&&lineOfSight(p,enemy)){enemy.stunUntil=now+this.params.stunMs;enemy.vx=enemy.vz=0;interrupt(enemy);}}
  }
  preview(p:Player,input:Input):Preview{return {yaw:Math.atan2(input.aimX??p.aimX,input.aimZ??p.aimZ),color:'#e9a23c',cone:{...p,radius:this.params.range,arc:this.params.cone}};}
}
