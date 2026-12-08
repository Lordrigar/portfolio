import { BaseAbility } from './BaseAbility.ts';
import type { AbilityContext, Input, Player, Preview } from '../core/contracts.ts';
import { abilityTarget, clippedReach } from '../targeting.mjs';
import { lineOfSight } from '../queries.mjs';
import {  addEffect, healArea, type Healing } from './effects.ts';
export class HealingThrowAbility extends BaseAbility<Healing & {range:number}> {
  readonly type='healingThrow';
  cast({world,actor:p,now}:AbilityContext){
    const target=abilityTarget(p,p.input??{},this.params.range),distance=Math.hypot(target.x-p.x,target.z-p.z);
    this.animate(p,'SkillToast',now);
    if(distance<.2)healArea(world,target,p,now,this.params);
    else world.projectiles.push({id:++world.counter,ownerId:p.id,team:p.team as 0|1,kind:this.presentation.projectileKind??'restorative',x:p.x,z:p.z,vx:(target.x-p.x)/distance*12,vz:(target.z-p.z)/distance*12,remaining:distance,damage:0,healing:{heal:this.params.heal,healRadius:this.params.healRadius}});
  }
  preview(p:Player,input:Input):Preview{
    const target=abilityTarget(p,input,this.params.range),yaw=Math.atan2(target.x-p.x,target.z-p.z),length=clippedReach(p,yaw,Math.hypot(target.x-p.x,target.z-p.z),.12);
    const end={x:p.x+Math.sin(yaw)*length,z:p.z+Math.cos(yaw)*length};
    return {yaw,color:'#33cb8e',range:{...p,radius:this.params.range},area:{...end,radius:this.params.healRadius},lane:{from:p,to:end,width:.16}};
  }
}
export class ShieldAuraAbility extends BaseAbility<{duration:number;allyRange:number;shield:number;allyShield:number}> {
  readonly type='shieldAura';
  cast({world,actor:p,now}:AbilityContext){
    const kit=this.params;this.animate(p,'UltimateDrink',now);p.ultimateUntil=now+kit.duration;
    for(const ally of world.players)if(ally.team===p.team&&ally.alive&&Math.hypot(ally.x-p.x,ally.z-p.z)<=kit.allyRange&&lineOfSight(p,ally)){ally.shield=Math.max(ally.shield??0,ally===p?kit.shield:kit.allyShield);ally.shieldUntil=now+kit.duration;}
    addEffect(world,'shield',p,kit.allyRange,now);
  }
  expire({actor:p,now}:AbilityContext){if(p.ultimateUntil&&p.ultimateUntil<=now&&p.alive)this.animate(p,'UltimateEnd',now);}
  preview(p:Player,input:Input):Preview{return {yaw:Math.atan2(input.aimX??p.aimX,input.aimZ??p.aimZ),color:'#e9a23c',area:{...p,radius:this.params.allyRange}};}
}
