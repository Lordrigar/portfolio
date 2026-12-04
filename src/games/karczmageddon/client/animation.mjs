import { AnimationClip, AnimationMixer, LoopOnce, LoopRepeat } from 'three';
const ATTACKS={fox:'AttackBottle',krecik:'AttackHammer',janosik:'AttackAxeA','gypsy-king':'AttackCoin'};
export function createAnimationController(model, clips, characterId) {
  const mixer=new AnimationMixer(model), actions=new Map();
  const lower=/^(Root|Pelvis|Thigh|Shin|Foot)/;
  for(const clip of clips){
    for(const layer of ['lower','upper']){
      const part=new AnimationClip(`${clip.name}-${layer}`,clip.duration,clip.tracks.filter(t=>lower.test(t.name)===(layer==='lower')));
      actions.set(part.name,mixer.clipAction(part));
    }
    actions.set(clip.name,mixer.clipAction(clip));
  }
  let motion='', upper=null, lowerAction=null, full=null, priority='', attackSeq=0, actionSeq=0, shown='Idle';
  function stopAll(){mixer.stopAllAction();motion='';upper=lowerAction=full=null;priority='';}
  function play(name,repeat=false,clamp=false){
    const action=actions.get(name);if(!action)return null;
    action.stopFading().reset().setEffectiveWeight(1).setEffectiveTimeScale(1).setLoop(repeat?LoopRepeat:LoopOnce,repeat?Infinity:1);
    action.clampWhenFinished=clamp;action.play();return action;
  }
  function base(p){
    const speed=Math.hypot(p.vx??0,p.vz??0),dot=(p.vx??0)*p.aimX+(p.vz??0)*p.aimZ,cross=(p.vx??0)*p.aimZ-(p.vz??0)*p.aimX;
    const next=speed<.15?'Idle':Math.abs(dot)>speed*.6?(dot>0?'RunForward':'RunBackward'):cross>0?'StrafeLeft':'StrafeRight';
    if(characterId==='fox'&&next==='Idle'&&p.ultimateUntil>(p.now??0))return 'EmpoweredIdle';
    const prefix=characterId==='janosik'&&p.axeAway?'Unarmed':'';
    return actions.has(`${prefix}${next}`)?`${prefix}${next}`:next;
  }
  function startOverlay(name,p){
    full?.stop();full=null;upper?.stop();lowerAction?.stop();
    // Stop every locomotion layer before replacing it. Faded / stopped actions
    // must not retain weight and silently blend the new attack back to idle.
    for(const [key,a] of actions)if(key.endsWith('-upper')||key.endsWith('-lower'))a.stop();
    motion=base(p);upper=play(`${name}-upper`);
    lowerAction=play(`${Math.hypot(p.vx??0,p.vz??0)<.15?name:motion}-lower`,Math.hypot(p.vx??0,p.vz??0)>=.15);
    shown=name;
  }
  return {
    mixer,actions,get clipName(){return shown;},
    // Reusable across React StrictMode cleanup; retain mixer bindings.
    stop(){stopAll();attackSeq=actionSeq=0;shown='Idle';},
    update(p,delta){
      const hard=!p.alive?'Knockout':p.stunUntil>(p.now??0)?'Stunned':p.charge?(p.actionName==='ChargeStart'?'ChargeStart':'ChargeLoop'):p.leap?(p.actionName==='UltimateTakeoff'?'UltimateTakeoff':'UltimateAir'):'';
      if(hard){
        if(priority!==hard){stopAll();priority=hard;full=play(hard,hard==='Stunned'||hard==='ChargeLoop'||hard==='UltimateAir',hard==='Knockout'||hard==='ChargeStart'||hard==='UltimateTakeoff');shown=hard;}
        attackSeq=p.attackSeq??0;actionSeq=p.actionSeq??0;
      }else{
        if(priority){stopAll();priority='';}
        if(!p.attackSeq&&attackSeq){stopAll();attackSeq=0;}
        if(!p.actionSeq&&actionSeq){stopAll();actionSeq=0;}
        const newAction=p.actionSeq&&p.actionSeq!==actionSeq;
        if(newAction){actionSeq=p.actionSeq;startOverlay(p.actionName,p);}
        if(p.attackSeq&&p.attackSeq!==attackSeq){attackSeq=p.attackSeq;startOverlay(p.attackName||ATTACKS[characterId],p);}
        if(upper&&!upper.isRunning()){upper.stop();upper=null;lowerAction?.stop();lowerAction=null;motion='';}
        const next=base(p);
        if(!upper){
          if(next!==motion||!lowerAction?.isRunning()){
            for(const a of actions.values())a.stop();
            lowerAction=play(`${next}-lower`,true);play(`${next}-upper`,true);motion=next;shown=next;
          }
        }else if(Math.hypot(p.vx??0,p.vz??0)>.15&&next!==motion){lowerAction?.stop();lowerAction=play(`${next}-lower`,true);motion=next;}
      }
      mixer.update(Math.min(delta,.1));
    },
  };
}
