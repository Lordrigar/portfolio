import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { primaryAim, primaryStats } from '../shared/primary-aim.mjs';
import { COVER } from '../shared/map.mjs';
import { segmentBox } from '../shared/queries.mjs';
import { KITS } from '../shared/fighters.mjs';
import { lineOfSight } from '../shared/queries.mjs';
import { resolvePosition } from '../shared/movement.mjs';
export default function TargetPreview({controls,playerRef,character}){
  const ring=useRef(),cone=useRef(),melee=useRef(),lane=useRef();
  const arc=primaryStats({character}).arc??90;
  useFrame(()=>{
    const p=playerRef.current,kit=KITS[character],kind=controls.aiming||(controls.mouseAiming?'attack':null),input=controls.read();
    melee.current.visible=lane.current.visible=false;
    ring.current.visible=Boolean(kind);cone.current.visible=kind==='ult'&&character==='gypsy-king';
    if(!kind)return;
    if(kind==='attack'){
      const stats=primaryStats(p),aim=primaryAim(p,input,stats),yaw=Math.atan2(aim.aimX,aim.aimZ);
      if(stats.kind==='melee'){
        ring.current.visible=false;melee.current.visible=true;
        melee.current.position.set(p.x,.98,p.z);melee.current.rotation.y=yaw;melee.current.scale.set(stats.range,1,stats.range);
      }else{
        let fraction=1;
        for(const wall of COVER){const hit=segmentBox(p,aim,wall,.12);if(hit!==null)fraction=Math.min(fraction,hit);}
        const distance=aim.range*fraction;
        lane.current.visible=true;lane.current.position.set(p.x,.97,p.z);lane.current.rotation.y=yaw;lane.current.scale.z=Math.max(.001,distance);
        ring.current.visible=stats.kind==='bottle';ring.current.material.color.set('#9ce4f2');
        ring.current.position.set(p.x+aim.aimX*distance,.98,p.z+aim.aimZ*distance);ring.current.scale.setScalar(1.35);
      }
      return;
    }
    const dx=(input.targetX??p.x+p.aimX*kit.range)-p.x,dz=(input.targetZ??p.z+p.aimZ*kit.range)-p.z,d=Math.hypot(dx,dz),scale=d>kit.range?kit.range/d:1;
    const target=resolvePosition(p.x+dx*scale,p.z+dz*scale);
    ring.current.material.color.set(character==='janosik'&&kind==='skill'&&!lineOfSight(p,target)?'#ff806b':character==='fox'&&kind==='skill'?'#8affbd':character==='krecik'&&kind==='ult'?'#ffbb72':'#9ce4f2');
    const self=(character==='fox'&&kind==='ult')||(character==='krecik'&&kind==='skill')||(character==='gypsy-king'&&kind==='skill')||(character==='janosik'&&kind==='ult');
    ring.current.position.set(self?p.x:target.x,.98,self?p.z:target.z);
    ring.current.scale.setScalar(character==='krecik'&&kind==='ult'?kit.slamRadius:character==='fox'?(kind==='skill'?kit.healRadius:kit.allyRange):1);
    cone.current.position.set(p.x,.99,p.z);cone.current.rotation.y=Math.atan2(p.aimX,p.aimZ);
  });
  return <><group ref={melee} visible={false}><mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[0.05,1,36,1,-Math.PI/2-arc*Math.PI/360,arc*Math.PI/180]}/><meshBasicMaterial color="#9ce4f2" transparent opacity={.22} depthWrite={false}/></mesh></group><group ref={lane} visible={false}><mesh position={[0,0,.5]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.12,1]}/><meshBasicMaterial color="#9ce4f2" transparent opacity={.6} depthWrite={false}/></mesh></group><mesh ref={ring} visible={false} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.93,1,40]}/><meshBasicMaterial color="#9ce4f2" transparent opacity={.8} depthWrite={false}/></mesh><group ref={cone} visible={false}><mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.2,6,36,1,-Math.PI/2-75*Math.PI/360,75*Math.PI/180]}/><meshBasicMaterial color="#ffe2a8" transparent opacity={.3} depthWrite={false}/></mesh></group></>;
}
