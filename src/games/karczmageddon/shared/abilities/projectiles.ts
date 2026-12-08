import { BaseAbility } from './BaseAbility.ts';
import type { AbilityContext, AbilitySlot, Input, Player, Preview } from '../core/contracts.ts';
import { ARENA } from '../map.mjs';
import { abilityTarget,clippedReach } from '../targeting.mjs';
import { lineOfSight,segmentCircle } from '../queries.mjs';
import { revealAction } from '../visibility.mjs';
import { addEffect,radial } from './effects.ts';
interface ReturningParams {range:number;throwDamage:number;returnDamage:number;impactRadius:number;impactDamage:number}
export class ReturningWeaponAbility extends BaseAbility<ReturningParams>{
  readonly type='returningWeapon';
  override snapshot(p:Player){return {axeAway:Boolean(p.axeAway)};}
  override status(p:Player,now:number,slot:AbilitySlot,aiming=false){return aiming?'Aim · release to cast':p.axeAway?'Axe returning':super.status(p,now,slot,aiming);}
  override ready(p:Player,now:number,slot:AbilitySlot){return !p.axeAway&&super.ready(p,now,slot);}
  override canCast({actor:p}:AbilityContext){return !p.axeAway&&lineOfSight(p,abilityTarget(p,p.input??{},this.params.range));}
  cast({world,actor:p,now}:AbilityContext){const target=abilityTarget(p,p.input??{},this.params.range);this.animate(p,'SkillThrow',now);p.axeAway=true;world.axeThrows.push({id:++world.counter,ownerId:p.id,kind:this.presentation.projectileKind??'axe',team:p.team as 0|1,x:p.x,z:p.z,targetX:target.x,targetZ:target.z,phase:'out',hitIds:[],pauseUntil:0,expiresAt:now+4000});}
  override reset(p:Player){p.axeAway=false;p.nextAxeRevealAt=0;}
  override updateProjectiles({world,actor:owner,now,dt,hits}:AbilityContext){
    const keep=[];
    for(const axe of world.axeThrows){
      if(axe.ownerId!==owner.id){keep.push(axe);continue;}
      if(now>=axe.expiresAt){owner.axeAway=false;continue;}
      if(now>=(owner.nextAxeRevealAt??0)){revealAction(world,owner,now);owner.nextAxeRevealAt=now+200;}
      if(axe.phase==='pause'){if(now<axe.pauseUntil){keep.push(axe);continue;}axe.phase='return';axe.hitIds=[];}
      const target=axe.phase==='out'?{x:axe.targetX,z:axe.targetZ}:owner;
      const dx=target.x-axe.x,dz=target.z-axe.z,distance=Math.hypot(dx,dz),step=Math.min(distance,14*dt),end={x:axe.x+(distance?dx/distance*step:0),z:axe.z+(distance?dz/distance*step:0)};
      for(const enemy of world.players)if(enemy.alive&&enemy.team!==axe.team&&!axe.hitIds.includes(enemy.id)&&segmentCircle(axe,end,enemy,ARENA.playerRadius+.25)!==null&&lineOfSight(axe,enemy)){axe.hitIds.push(enemy.id);hits.push([enemy,axe.phase==='out'?this.params.throwDamage:this.params.returnDamage,owner.id]);}
      Object.assign(axe,end);
      if(distance<=step+.001){if(axe.phase==='out'){axe.phase='pause';axe.pauseUntil=now+250;addEffect(world,'axe-impact',axe,this.params.impactRadius,now);radial(world,{...axe,id:owner.id},this.params.impactRadius,this.params.impactDamage,hits);}else{owner.axeAway=false;this.animate(owner,'CatchAxe',now);addEffect(world,'axe-catch',owner,.6,now,350);continue;}}
      keep.push(axe);
    }
    world.axeThrows=keep;
  }
  preview(p:Player,input:Input):Preview{const target=abilityTarget(p,input,this.params.range);return {yaw:Math.atan2(target.x-p.x,target.z-p.z),color:lineOfSight(p,target)?'#34bddf':'#ff806b',range:{...p,radius:this.params.range},area:{...target,radius:this.params.impactRadius},lane:{from:p,to:target,width:.16}};}
}
export class EmpoweredAttacksAbility extends BaseAbility<{echoSwings:number;duration:number;echoRange:number;meleeRange:number;meleeArc:number}>{
  readonly type='empoweredAttacks';
  override snapshot(p:Player){return {echoSwings:p.echoSwings??0};}
  protected override activeLabel(p:Player){return `${p.echoSwings} swings`;}
  cast({actor:p,now}:AbilityContext){this.animate(p,'UltimateActivate',now);p.echoSwings=this.params.echoSwings;p.echoUntil=p.ultimateUntil=now+this.params.duration;}
  override expire({actor:p,now}:AbilityContext){if(p.echoUntil<=now)p.echoSwings=0;}
  override reset(p:Player){p.echoSwings=p.echoUntil=0;}
  preview(p:Player,input:Input):Preview{const yaw=Math.atan2(input.aimX??p.aimX,input.aimZ??p.aimZ),length=clippedReach(p,yaw,this.params.echoRange,.12);return {yaw,color:'#e9a23c',cone:{...p,radius:this.params.meleeRange+ARENA.playerRadius,arc:this.params.meleeArc},lane:{from:p,to:{x:p.x+Math.sin(yaw)*length,z:p.z+Math.cos(yaw)*length},width:.4}};}
}
