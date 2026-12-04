import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { KITS } from '../shared/fighters.mjs';
import { lineOfSight } from '../shared/queries.mjs';
import { resolvePosition } from '../shared/movement.mjs';
export default function TargetPreview({controls,playerRef,character}){
  const ring=useRef(),cone=useRef();
  useFrame(()=>{
    const p=playerRef.current,kit=KITS[character],kind=controls.aiming,input=controls.read();
    ring.current.visible=Boolean(kind);cone.current.visible=kind==='ult'&&character==='gypsy-king';
    if(!kind)return;
    const dx=(input.targetX??p.x+p.aimX*kit.range)-p.x,dz=(input.targetZ??p.z+p.aimZ*kit.range)-p.z,d=Math.hypot(dx,dz),scale=d>kit.range?kit.range/d:1;
    const target=resolvePosition(p.x+dx*scale,p.z+dz*scale);
    ring.current.material.color.set(character==='janosik'&&kind==='skill'&&!lineOfSight(p,target)?'#ff806b':'#9ce4f2');
    const self=(character==='fox'&&kind==='ult')||(character==='krecik'&&kind==='skill')||(character==='gypsy-king'&&kind==='skill')||(character==='janosik'&&kind==='ult');
    ring.current.position.set(self?p.x:target.x,.98,self?p.z:target.z);
    ring.current.scale.setScalar(character==='krecik'&&kind==='ult'?kit.slamRadius:character==='fox'?(kind==='skill'?kit.healRadius:kit.allyRange):1);
    cone.current.position.set(p.x,.99,p.z);cone.current.rotation.y=Math.atan2(p.aimX,p.aimZ);
  });
  return <><mesh ref={ring} visible={false} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.93,1,40]}/><meshBasicMaterial color="#9ce4f2" transparent opacity={.8} depthWrite={false}/></mesh><group ref={cone} visible={false}><mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.2,6,36,1,-Math.PI/2-75*Math.PI/360,75*Math.PI/180]}/><meshBasicMaterial color="#ffe2a8" transparent opacity={.3} depthWrite={false}/></mesh></group></>;
}
