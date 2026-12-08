import assert from 'node:assert/strict';
import test from 'node:test';
import { createTouchAttack } from '../src/games/karczmageddon/client/touch-attack.mjs';
import { createMouseAttack } from '../src/games/karczmageddon/client/mouse-attack.mjs';
import { stickInput } from '../src/games/karczmageddon/client/stick-input.mjs';
import { neutralInput } from '../src/games/karczmageddon/shared/fighters.mjs';
import { stepCombat } from '../src/games/karczmageddon/shared/combat.mjs';
import { parseInput } from '../src/games/karczmageddon/shared/protocol.mjs';

test('all characters can hold and rotate the attack stick beyond multiple cooldowns without firing; release fires only once',()=>{
 for(const character of ['fox','krecik','janosik','gypsy-king']){
  const command=createMouseAttack(),input=neutralInput();
  const stick=createTouchAttack({canUse:()=>true,aim:(x,z)=>Object.assign(input,{aimX:x,aimZ:z}),release:(x,z)=>{command.begin();command.release({aimX:x,aimZ:z});}});
  const p={id:'me',character,team:0,connected:true,alive:true,hp:100,maxHp:100,x:-4,z:-6.5,aimX:1,aimZ:0,input};
  const world={players:[p]};let seq=0,now=1000;
  const tick=()=>{p.input=parseInput({...input,...command.read(),seq:++seq});stepCombat(world,1/30,now);now+=1000/30;};
  stick.begin();
  for(let i=0;i<120;i++){
   const sample=stickInput(i%2?70:15,i%3?-70:0,30);stick.update(sample.x,sample.z);tick();
   assert.equal(command.read().fireSeq,0);assert.equal(p.attackSeq??0,0);
  }
  stick.update(0,-1);assert.equal(stick.finish(),true);assert.equal(stick.finish(),false);
  assert.equal(command.read().fireAimX,0);assert.equal(command.read().fireAimZ,-1);
  assert.equal(command.read().fireTargetX,undefined);
  for(let i=0;i<90;i++)tick();
  assert.equal(p.attackSeq,1,`${character} must not repeat after release or after cooldown`);
  stick.begin();stick.update(1,0);stick.finish();tick();assert.equal(p.attackSeq,2);
 }
});
test('centering, pointer cancellation and loss of availability discard the held attack without arming a later release',()=>{
 let enabled=true,releases=0;const stick=createTouchAttack({canUse:()=>enabled,aim:()=>{},release:()=>releases++});
 stick.begin();stick.update(1,0);stick.update(0,0);assert.equal(stick.finish(),false);
 stick.begin();stick.update(1,0);stick.cancel();assert.equal(stick.finish(),false);
 stick.begin();stick.update(1,0);enabled=false;assert.equal(stick.finish(),false);
 enabled=true;assert.equal(stick.finish(),false);
 stick.begin();stick.update(1,0);enabled=false;stick.update(1,0);enabled=true;assert.equal(stick.finish(),false);
 enabled=false;assert.equal(stick.begin(),false);enabled=true;stick.update(1,0);assert.equal(stick.finish(),false);
 assert.equal(stick.aiming,false);assert.equal(stick.holding,false);assert.equal(releases,0);
});
test('touch and mouse releases share one deduplication sequence and capture the final touch direction',()=>{
 const commands=createMouseAttack(),aims=[];
 const stick=createTouchAttack({canUse:()=>true,aim:(x,z)=>aims.push([x,z]),release:(x,z)=>{commands.begin();commands.release({aimX:x,aimZ:z});}});
 commands.begin();commands.release({aimX:1,aimZ:0,targetX:9,targetZ:4});assert.equal(commands.read().fireSeq,1);
 stick.begin();stick.update(-1,0);assert.equal(stick.aiming,true);stick.update(0,1);stick.finish();
 assert.equal(commands.read().fireSeq,2);assert.equal(commands.read().fireAimX,0);assert.equal(commands.read().fireAimZ,1);
 assert.equal(commands.read().fireTargetX,undefined);assert.deepEqual(aims,[[-1,0],[0,1]]);
 commands.begin();commands.release({aimX:-1,aimZ:0});assert.equal(commands.read().fireSeq,3);
});
