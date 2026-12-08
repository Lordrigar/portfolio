import type { Aim, AttackBehavior, CombatWorld, Hits, Input, Player, Preview } from './contracts.ts';
import { ARENA } from '../map.mjs';
import { lineOfSight } from '../queries.mjs';
import { clippedReach } from '../targeting.mjs';
export interface Impact {type:'poisonPuddle';radius:number;lifetime:number}
export interface ProjectileOptions {kind:string;speed:number;range:number;damage:number;piercing?:boolean;impact?:Impact}
export interface AttackOptions {
  damage:number;range:number;cooldown:number;animations:string[];kind?:string;speed?:number;arc?:number;
  piercing?:boolean;impact?:Impact;alternate?:{when:string;attack:BaseAttack};
  empowered?:{charges:string;animations:string[];projectile:ProjectileOptions};
}
export const readActorState=(p:Player,key:string):unknown=>(p as unknown as Record<string,unknown>)[key];
const writeActorState=(p:Player,key:string,value:unknown)=>{(p as unknown as Record<string,unknown>)[key]=value;};
export abstract class BaseAttack implements AttackBehavior {
  abstract readonly type:'melee'|'projectile'|'targetedThrow';
  readonly damage:number;readonly range:number;readonly cooldown:number;readonly animations:string[];
  readonly kind:string;readonly speed:number;readonly arc:number;readonly impact?:Impact;readonly piercing:boolean;
  readonly alternate?:AttackOptions['alternate'];readonly empowered?:AttackOptions['empowered'];
  constructor(options:AttackOptions){
    this.damage=options.damage;this.range=options.range;this.cooldown=options.cooldown;this.animations=options.animations;this.kind=options.kind??'melee';this.speed=options.speed??0;this.arc=options.arc??0;this.impact=options.impact;this.piercing=options.piercing??false;this.alternate=options.alternate;this.empowered=options.empowered;
    if(!this.animations.length||!(this.range>0)||!(this.cooldown>0)||!Number.isFinite(this.damage)||this.damage<0)throw new Error('Invalid attack definition');
  }
  resolve(p:Player):BaseAttack{return this.alternate&&readActorState(p,this.alternate.when)?this.alternate.attack:this;}
  empoweredFor(p:Player){return this.empowered&&Number(readActorState(p,this.empowered.charges))>0?this.empowered:null;}
  aim(p:Player,input:Input):Aim{return this.direction(p,input,this.range);}
  protected direction(p:Player,input:Input,range:number):Aim{
    let x=input.aimX??p.aimX,z=input.aimZ??p.aimZ;const scale=Math.max(Math.abs(x),Math.abs(z));
    if(scale>1e-6){const length=Math.hypot(x/scale,z/scale);x=x/scale/length;z=z/scale/length;}else{x=p.aimX;z=p.aimZ;}
    return {aimX:x,aimZ:z,range,x:p.x+x*range,z:p.z+z*range};
  }
  execute(world:CombatWorld,p:Player,aim:Aim,hits:Hits){
    const empowered=this.empoweredFor(p),animations=empowered?.animations??this.animations;p.attackName=animations[(p.attackSeq??0)%animations.length];
    if(empowered){writeActorState(p,empowered.charges,Number(readActorState(p,empowered.charges))-1);spawnProjectile(world,p,empowered.projectile,{...aim,range:empowered.projectile.range},true);}
    this.strike(world,p,aim,hits,Boolean(empowered));
  }
  protected abstract strike(world:CombatWorld,p:Player,aim:Aim,hits:Hits,empowered:boolean):void;
  preview(p:Player,input:Input):Preview{
    const aim=this.aim(p,input),yaw=Math.atan2(aim.aimX,aim.aimZ),result=this.footprint(p,aim,yaw),empowered=this.empoweredFor(p);
    if(empowered){const length=clippedReach(p,yaw,empowered.projectile.range,.12);result.lane={from:p,to:{x:p.x+Math.sin(yaw)*length,z:p.z+Math.cos(yaw)*length},width:.24};}
    return result;
  }
  protected abstract footprint(p:Player,aim:Aim,yaw:number):Preview;
}
export class MeleeAttack extends BaseAttack {
  readonly type='melee';
  protected strike(world:CombatWorld,p:Player,aim:Aim,hits:Hits,empowered:boolean){
    for(const enemy of world.players){if(enemy.team===p.team||!enemy.alive)continue;const dx=enemy.x-p.x,dz=enemy.z-p.z,d=Math.hypot(dx,dz);if(d<=this.range+ARENA.playerRadius&&(d<1e-8||(dx*aim.aimX+dz*aim.aimZ)/d>=Math.cos(this.arc/2*Math.PI/180))&&lineOfSight(p,enemy))hits.push([enemy,this.damage,p.id,empowered]);}
  }
  protected footprint(p:Player,_aim:Aim,yaw:number):Preview{return {yaw,color:'#34bddf',cone:{...p,radius:this.range+ARENA.playerRadius,arc:this.arc}};}
}
export class ProjectileAttack extends BaseAttack {
  readonly type:'projectile'|'targetedThrow'='projectile';
  constructor(options:AttackOptions & {kind:string;speed:number}){super(options);if(!(this.speed>0))throw new Error('Projectile speed must be positive');}
  protected strike(world:CombatWorld,p:Player,aim:Aim){spawnProjectile(world,p,{kind:this.kind,speed:this.speed,range:this.range,damage:this.damage,piercing:this.piercing,impact:this.impact},aim);}
  protected footprint(p:Player,aim:Aim,yaw:number):Preview{const length=clippedReach(p,yaw,aim.range,.12),end={x:p.x+aim.aimX*length,z:p.z+aim.aimZ*length};return {yaw,color:'#34bddf',lane:{from:p,to:end,width:.24},...(this.impact?{area:{...end,radius:this.impact.radius}}:{})};}
}
export class TargetedThrowAttack extends ProjectileAttack {
  override readonly type='targetedThrow';
  override aim(p:Player,input:Input):Aim{
    if(!Number.isFinite(input.targetX)||!Number.isFinite(input.targetZ))return super.aim(p,input);
    const x=input.targetX!-p.x,z=input.targetZ!-p.z,range=Math.min(this.range,Math.hypot(x,z));
    return this.direction(p,{...input,aimX:x,aimZ:z},range);
  }
}
function spawnProjectile(world:CombatWorld,p:Player,attack:ProjectileOptions,aim:Aim,ultimate=false){
  if(world.projectiles.length>=64)return;
  world.projectiles.push({id:++world.counter,ownerId:p.id,team:p.team as 0|1,kind:attack.kind,x:p.x,z:p.z,vx:aim.aimX*attack.speed,vz:aim.aimZ*attack.speed,remaining:aim.range,damage:attack.damage,...(attack.impact?{impact:attack.impact}:{}),...(attack.piercing?{piercing:true,hitIds:[]}:{}),...(ultimate?{ultimate:true}:{})});
}
