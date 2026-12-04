import { AnimationClip, AnimationMixer, LoopOnce, LoopRepeat } from 'three';
export function createAnimationController(model, clips, characterId) {
  const mixer = new AnimationMixer(model), actions = new Map();
  const lower = /^(Root|Pelvis|Thigh|Shin|Foot)/;
  for (const clip of clips) {
    for (const layer of ['lower', 'upper']) {
      const part = new AnimationClip(`${clip.name}-${layer}`, clip.duration, clip.tracks.filter(track => lower.test(track.name) === (layer === 'lower')));
      actions.set(`${clip.name}-${layer}`, mixer.clipAction(part));
    }
    actions.set(clip.name, mixer.clipAction(clip));
  }
  let motion = '', attack = null, attackSeq = 0, dead = false;
  return {
    mixer, actions,
    // React StrictMode can stop and restart this same controller. Do not uncache
    // its property bindings while its reusable AnimationActions still refer to them.
    stop() { mixer.stopAllAction(); motion = ''; attack = null; attackSeq = 0; dead = false; },
    update(p, delta) {
      if (!p.alive) {
        if (!dead) {
          mixer.stopAllAction(); const death = actions.get('Knockout');
          death.setLoop(LoopOnce, 1); death.clampWhenFinished = true; death.reset().play();
          dead = true; motion = ''; attack = null;
        }
      } else {
        if (dead) { mixer.stopAllAction(); dead = false; }
        if (!p.attackSeq && attackSeq) {
          attackSeq = 0; attack?.stop(); attack = null;
          actions.get(`${motion}-upper`)?.reset().setLoop(LoopRepeat, Infinity).play();
        }
        const speed = Math.hypot(p.vx ?? 0, p.vz ?? 0);
        const dot = (p.vx ?? 0) * p.aimX + (p.vz ?? 0) * p.aimZ;
        const cross = (p.vx ?? 0) * p.aimZ - (p.vz ?? 0) * p.aimX;
        const next = speed < 0.15 ? 'Idle' : Math.abs(dot) > speed * 0.6 ? (dot > 0 ? 'RunForward' : 'RunBackward') : cross > 0 ? 'StrafeLeft' : 'StrafeRight';
        if (next !== motion) {
          for (const layer of ['lower', 'upper']) {
            if (motion) actions.get(`${motion}-${layer}`)?.fadeOut(0.1);
            if (layer === 'upper' && attack) continue;
            actions.get(`${next}-${layer}`)?.reset().setLoop(LoopRepeat, Infinity).fadeIn(0.1).play();
          }
          motion = next;
        }
        if (p.attackSeq && p.attackSeq !== attackSeq) {
          attackSeq = p.attackSeq; actions.get(`${motion}-upper`)?.stop(); attack?.stop();
          const name = { fox: 'AttackBottle', krecik: 'AttackHammer', janosik: 'AttackAxeA', 'gypsy-king': 'AttackCoin' }[characterId];
          attack = actions.get(`${name}-upper`); attack.reset().setLoop(LoopOnce, 1).play();
        }
        if (attack && !attack.isRunning()) { attack.stop(); attack = null; actions.get(`${motion}-upper`)?.reset().setLoop(LoopRepeat, Infinity).play(); }
      }
      mixer.update(Math.min(delta, 0.1));
    },
  };
}
