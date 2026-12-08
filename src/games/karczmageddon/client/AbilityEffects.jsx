import { FIGHTERS } from '../shared/fighters.mjs';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Matrix4, Quaternion, Vector3 } from 'three';
const clamp = n => Math.max(0,Math.min(1,n));
const timeAt = (now,at) => now+Math.max(0,Math.min(100,performance.now()-at));
const palette = {heal:'#8affbd',shield:'#8bdcff',landing:'#ffbb72',stomp:'#ecc081',slam:'#ffc57b','axe-impact':'#92e8ff','axe-catch':'#baffdf'};

// One bounded instance batch per transient event; geometry/material are reused.
export function AbilityArea({effect,serverNow,receivedAt}) {
  const ring=useRef(),dots=useRef(),crosses=useRef();
  const matrix=useMemo(()=>new Matrix4(),[]),position=useMemo(()=>new Vector3(),[]),rotation=useMemo(()=>new Quaternion(),[]),scale=useMemo(()=>new Vector3(),[]);
  const color=palette[effect.kind]??'#ffdfad', landing=effect.kind==='landing', heal=effect.kind==='heal';
  useFrame(({camera})=>{
    const progress=clamp((timeAt(serverNow,receivedAt)-effect.createdAt)/Math.max(1,effect.expiresAt-effect.createdAt));
    ring.current.scale.setScalar(effect.radius*(landing?1:.18+.82*progress));
    ring.current.material.opacity=landing?.65:.65*(1-progress);
    for(let i=0;i<20;i++){
      const angle=i*2.399963,spread=landing?1:.2+.8*progress;
      const radius=effect.radius*spread*(landing?1:.4+(i%5)*.12);
      const y=landing?.08+Math.sin(progress*12+i)*.06:heal?progress*1.25:Math.sin(progress*Math.PI)*(.25+(i%4)*.13);
      matrix.makeScale(.055*(1-progress*.6),.055*(1-progress*.6),.055*(1-progress*.6));
      matrix.setPosition(Math.sin(angle)*radius,y,Math.cos(angle)*radius);dots.current.setMatrixAt(i,matrix);
    }
    dots.current.instanceMatrix.needsUpdate=true;
    if(crosses.current){
      rotation.copy(camera.quaternion);
      for(let i=0;i<4;i++)for(let axis=0;axis<2;axis++){
        const angle=i*Math.PI/2+progress*.4;
        position.set(Math.sin(angle)*effect.radius*.55,.2+progress,Math.cos(angle)*effect.radius*.55);
        scale.set(axis?.24:.07,axis?.07:.24,.04).multiplyScalar(1-progress*.3);
        matrix.compose(position,rotation,scale);crosses.current.setMatrixAt(i*2+axis,matrix);
      }
      crosses.current.instanceMatrix.needsUpdate=true;
    }
  });
  return <group position={[effect.x,.95,effect.z]}>
    <mesh ref={ring} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.94,1,40]}/><meshBasicMaterial color={color} transparent opacity={.65} depthWrite={false}/></mesh>
    <instancedMesh ref={dots} args={[null,null,20]} frustumCulled={false}><octahedronGeometry args={[1]}/><meshBasicMaterial color={color} transparent opacity={.85} blending={AdditiveBlending} depthWrite={false}/></instancedMesh>
    {heal&&<instancedMesh ref={crosses} args={[null,null,8]} frustumCulled={false}><boxGeometry args={[1,1,1]}/><meshBasicMaterial color={color} transparent opacity={.9} depthWrite={false}/></instancedMesh>}
  </group>;
}
export function AbilityTrail({kind,aimX=0,aimZ=1,serverNow,receivedAt}) {
  const mesh=useRef(),matrix=useMemo(()=>new Matrix4(),[]);
  const color=kind==='restorative'?'#8affbd':kind==='axe-return'?'#baffdf':kind==='charge'?'#e7b879':'#91e7ff';
  useFrame(()=>{
    const age=timeAt(serverNow,receivedAt)/1000;
    for(let i=0;i<12;i++){
      const t=(age*2+i/12)%1,size=(kind==='charge'?.12:.065)*(1-t*.7);
      matrix.makeScale(size,size,size);
      matrix.setPosition(Math.sin(i*9+age*7)*(kind==='charge'?.4:.13),kind==='charge'?-0.75+t*.25:Math.sin(i+age*5)*.08,-t*(kind==='charge'?1.5:1));
      mesh.current.setMatrixAt(i,matrix);
    }
    mesh.current.instanceMatrix.needsUpdate=true;
  });
  return <group rotation={[0,Math.atan2(aimX,aimZ),0]}><instancedMesh ref={mesh} args={[null,null,12]} frustumCulled={false}><icosahedronGeometry args={[1,0]}/><meshBasicMaterial color={color} transparent opacity={.7} depthWrite={false}/></instancedMesh></group>;
}
export function ActorAbility({player,serverNow,receivedAt}) {
  const dots=useRef(),matrix=useMemo(()=>new Matrix4(),[]);
  const shield=player.shield>0,transform=Boolean(FIGHTERS[player.character].presentation.empoweredScale)&&player.ultimateUntil>serverNow;
  const toast=player.actionName==='SkillToast'&&serverNow-player.actionAt<650;
  const ending=Boolean(FIGHTERS[player.character].presentation.empoweredScale)&&player.actionName==='UltimateEnd'&&serverNow-player.actionAt<500;
  const active=shield||transform||toast||ending;
  useFrame(()=>{
    const age=timeAt(serverNow,receivedAt)/1000;
    if(!dots.current)return;
    for(let i=0;i<16;i++){
      const angle=age*1.8+i*2.399,phase=(age+i*.173)%1,radius=toast?.45:.85;
      const s=.05+Math.sin(phase*Math.PI)*.035;
      matrix.makeScale(s,s,s);matrix.setPosition(Math.sin(angle)*radius,.15+phase*1.4,Math.cos(angle)*radius);dots.current.setMatrixAt(i,matrix);
    }
    dots.current.instanceMatrix.needsUpdate=true;
  });
  return <group position={[player.x,.95,player.z]}>
    {player.charge&&<AbilityTrail kind="charge" aimX={player.aimX} aimZ={player.aimZ} serverNow={serverNow} receivedAt={receivedAt}/>}
    {active&&<instancedMesh ref={dots} args={[null,null,16]} frustumCulled={false}><octahedronGeometry args={[1]}/><meshBasicMaterial color={toast?'#8affbd':ending?'#efc581':'#8bdcff'} transparent opacity={.8} blending={AdditiveBlending} depthWrite={false}/></instancedMesh>}
  </group>;
}
export function MistParticles({zones,serverNow,receivedAt}) {
  const mesh=useRef(),matrix=useMemo(()=>new Matrix4(),[]);
  const visible=zones.filter(z=>z.kind==='mist').slice(-16);
  const count=Math.max(1,visible.length*4);
  useFrame(()=>{
    const age=timeAt(serverNow,receivedAt)/1000;
    visible.forEach((zone,index)=>{for(let i=0;i<4;i++){
      const phase=(age*.7+i*.25+index*.17)%1,angle=i*2.399+index;
      matrix.makeScale(.07+phase*.06,.07+phase*.06,.07+phase*.06);
      matrix.setPosition(zone.x+Math.sin(angle)*zone.radius*.65,.1+phase*.7,zone.z+Math.cos(angle)*zone.radius*.65);mesh.current.setMatrixAt(index*4+i,matrix);
    }});
    mesh.current.visible=visible.length>0;mesh.current.instanceMatrix.needsUpdate=true;
  });
  return <instancedMesh ref={mesh} args={[null,null,count]} frustumCulled={false}><icosahedronGeometry args={[1,0]}/><meshBasicMaterial color="#b88bd1" transparent opacity={.55} depthWrite={false}/></instancedMesh>;
}
