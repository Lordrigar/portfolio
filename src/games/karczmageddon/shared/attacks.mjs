// Compatibility API; behavior lives in typed BaseAttack subclasses.
import { MeleeAttack, ProjectileAttack, TargetedThrowAttack } from './core/Attack.ts';
export { BaseAttack, MeleeAttack, ProjectileAttack, TargetedThrowAttack } from './core/Attack.ts';
export const meleeAttack=options=>new MeleeAttack(options);
export const projectileAttack=options=>new ProjectileAttack(options);
export const targetedThrowAttack=options=>new TargetedThrowAttack(options);
export const empoweredAttack=(p,attack)=>attack.empoweredFor(p);
export const executePrimaryAttack=(world,p,attack,aim,hits)=>attack.execute(world,p,aim,hits);
export function applyProjectileImpact(world,shot,now){
  const effect=shot.impact;if(effect?.type!=='poisonPuddle')return;
  world.zones.push({id:++world.counter,x:shot.x,z:shot.z,radius:effect.radius,ownerId:shot.ownerId,team:shot.team,expiresAt:now+effect.lifetime});
  if(world.zones.length>12)world.zones.shift();
}
