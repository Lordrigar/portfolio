import { ARENA } from './map.mjs';
import { lineOfSight } from './queries.mjs';

/**
 * Reusable primary attacks. `kind` selects projectile artwork only.
 * @typedef {'melee'|'projectile'|'targetedThrow'} AttackType
 * @typedef {Object} AttackDefinition
 * @property {AttackType} type
 * @property {number} damage
 * @property {number} range
 * @property {number} cooldown Milliseconds.
 * @property {string[]} animations
 * @property {number} [arc] Melee cone in degrees.
 * @property {number} [speed] Projectile units per second.
 * @property {string} [kind] Projectile visual asset key.
 * @property {boolean} [piercing] Hit each enemy once without stopping.
 * @property {Object} [impact] Optional reusable impact effect.
 * @property {Object} [alternate] Replacement attack while its `when` state is truthy.
 * @property {Object} [empowered] Extra projectile, animation and consumed charge counter.
 */
/** @returns {AttackDefinition} */
export const meleeAttack = options => ({ ...options, type:'melee', kind:'melee' });
/** @returns {AttackDefinition} */
export const projectileAttack = options => ({ ...options, type:'projectile' });
/** @returns {AttackDefinition} */
export const targetedThrowAttack = options => ({ ...options, type:'targetedThrow' });
export const empoweredAttack = (p, attack) => attack.empowered && p[attack.empowered.charges] > 0 ? attack.empowered : null;

function spawnProjectile(world,p,attack,aim,ultimate=false) {
  if(world.projectiles.length>=64)return;
  world.projectiles.push({id:++world.counter,ownerId:p.id,team:p.team,kind:attack.kind,
    x:p.x,z:p.z,vx:aim.aimX*attack.speed,vz:aim.aimZ*attack.speed,remaining:aim.range,
    damage:attack.damage,...(attack.impact?{impact:attack.impact}:{}),
    ...(attack.piercing?{piercing:true,hitIds:[]}:{}),...(ultimate?{ultimate:true}:{})});
}
// Called by the authoritative simulation only; clients share definitions/aiming.
export function executePrimaryAttack(world,p,attack,aim,hits) {
  const empowered=empoweredAttack(p,attack);
  const animations=empowered?.animations??attack.animations;
  p.attackName=animations[(p.attackSeq??0)%animations.length];
  if(empowered){
    p[empowered.charges]--;
    spawnProjectile(world,p,empowered.projectile,{...aim,range:empowered.projectile.range},true);
  }
  if(attack.type==='melee'){
    for(const enemy of world.players){
      if(enemy.team===p.team||!enemy.alive)continue;
      const dx=enemy.x-p.x,dz=enemy.z-p.z,distance=Math.hypot(dx,dz);
      if(distance<=attack.range+ARENA.playerRadius&&(distance<1e-8||(dx*aim.aimX+dz*aim.aimZ)/distance>=Math.cos(attack.arc/2*Math.PI/180))&&lineOfSight(p,enemy))hits.push([enemy,attack.damage,p.id,Boolean(empowered)]);
    }
  }else spawnProjectile(world,p,attack,aim);
}
export function applyProjectileImpact(world,shot,now){
  const effect=shot.impact;
  if(effect?.type!=='poisonPuddle')return;
  world.zones.push({id:++world.counter,x:shot.x,z:shot.z,radius:effect.radius,ownerId:shot.ownerId,team:shot.team,expiresAt:now+effect.lifetime});
  if(world.zones.length>12)world.zones.shift();
}
