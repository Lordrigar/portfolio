import { empoweredAttack } from './attacks.mjs';
import { KITS, FIGHTERS, DT } from './fighters.mjs';
import { ARENA, COVER } from './map.mjs';
import { primaryAim, primaryStats } from './primary-aim.mjs';
import { resolvePosition } from './movement.mjs';
import { segmentBox, lineOfSight } from './queries.mjs';
export function abilityTarget(p,input,range) {
  const dx=Number.isFinite(input.targetX)?input.targetX-p.x:p.aimX*range;
  const dz=Number.isFinite(input.targetZ)?input.targetZ-p.z:p.aimZ*range;
  const length=Math.hypot(dx,dz),scale=length>range?range/length:1;
  return resolvePosition(p.x+dx*scale,p.z+dz*scale);
}
export function clippedReach(p,yaw,range,padding=0) {
  const end={x:p.x+Math.sin(yaw)*range,z:p.z+Math.cos(yaw)*range};
  let fraction=1;for(const wall of COVER){const t=segmentBox(p,end,wall,padding);if(t!==null)fraction=Math.min(fraction,t);}
  for(const [axis,extent]of [['x',ARENA.width],['z',ARENA.depth]]){const delta=end[axis]-p[axis];if(delta>0)fraction=Math.min(fraction,(extent/2-p[axis])/delta);else if(delta<0)fraction=Math.min(fraction,(-extent/2-p[axis])/delta);}
  return Math.max(0,range*fraction);
}
function chargeEnd(p,yaw,range) {
  let end={x:p.x,z:p.z},remaining=range;
  while(remaining>1e-6){const step=Math.min(remaining,KITS.krecik.chargeSpeed*DT),next=resolvePosition(end.x+Math.sin(yaw)*step,end.z+Math.cos(yaw)*step);
    const traveled=Math.hypot(next.x-end.x,next.z-end.z);end=next;remaining-=step;if(traveled<step*.7)break;
  }return end;
}
const ring=(p,radius)=>({x:p.x,z:p.z,radius});
// Cosmetic, actor-independent preview. Never considers concealed player positions.
export function attackPreview(p,input) {
  const stats=primaryStats(p),aim=primaryAim(p,input,stats),yaw=Math.atan2(aim.aimX,aim.aimZ),result={yaw,color:'#34bddf'};
  if(stats.type==='melee')result.cone={...ring(p,stats.range+ARENA.playerRadius),arc:stats.arc};
  else {
    const length=clippedReach(p,yaw,aim.range,.12),end={x:p.x+aim.aimX*length,z:p.z+aim.aimZ*length};
    result.lane={from:p,to:end,width:.24};if(stats.impact?.radius)result.area=ring(end,stats.impact.radius);
  }
  const empowered=empoweredAttack(p,stats);
  if(empowered){const length=clippedReach(p,yaw,empowered.projectile.range,.12);result.lane={from:p,to:{x:p.x+Math.sin(yaw)*length,z:p.z+Math.cos(yaw)*length},width:.24};}
  return result;
}
export function abilityPreview(p,input,kind) {
  const kit=KITS[p.character],dx=input.aimX??p.aimX,dz=input.aimZ??p.aimZ,yaw=Math.atan2(dx,dz);
  const result={yaw,color:kind==='ult'?'#e9a23c':'#34bddf'};
  if(p.character==='fox'&&kind==='ult'){result.area=ring(p,kit.allyRange);}
  else if(p.character==='gypsy-king'&&kind==='ult')result.cone={...ring(p,kit.range),arc:kit.cone};
  else if(p.character==='gypsy-king') {result.area=ring(p,kit.mistRadius);result.color='#c39ae3';}
  else if(p.character==='janosik'&&kind==='ult'){
    result.cone={...ring(p,FIGHTERS.janosik.attack.range+ARENA.playerRadius),arc:FIGHTERS.janosik.attack.arc};
    const length=clippedReach(p,yaw,kit.echoRange,.12);result.lane={from:p,to:{x:p.x+Math.sin(yaw)*length,z:p.z+Math.cos(yaw)*length},width:.4};
  } else if(p.character==='krecik'&&kind==='skill'){
    result.color='#e4772f';
    if(p.charge)result.area=ring(p,kit.stompRadius);
    else{const end=chargeEnd(p,yaw,kit.chargeSpeed*kit.chargeMs/1000);result.lane={from:p,to:end,width:ARENA.playerRadius*2};result.area=ring(end,kit.stompRadius);}
  } else {
    let target=abilityTarget(p,input,kit.range);result.range=ring(p,kit.range);
    result.yaw=Math.atan2(target.x-p.x,target.z-p.z);
    if(p.character==='fox'){
      const length=clippedReach(p,result.yaw,Math.hypot(target.x-p.x,target.z-p.z),.12);
      target={x:p.x+Math.sin(result.yaw)*length,z:p.z+Math.cos(result.yaw)*length};result.color='#33cb8e';
    }
    if(p.character==='janosik'&&!lineOfSight(p,target))result.color='#ff806b';
    result.area=ring(target,p.character==='fox'?kit.healRadius:p.character==='krecik'?kit.slamRadius:kit.impactRadius);
    result.lane={from:p,to:target,width:.16};
  }
  return result;
}
