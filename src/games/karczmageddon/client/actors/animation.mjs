import { AnimationClip, AnimationMixer, LoopOnce, LoopRepeat } from 'three';
import { readActorState } from '../../shared/attacks/index.ts';
import { FIGHTERS } from '../../shared/index.ts';
const BLEND_IN = 0.07,
  RECOVERY = 0.14;
export function createAnimationController(model, clips, characterId) {
  const mixer = new AnimationMixer(model),
    actions = new Map(),
    stops = new Map();
  const lower = /^(Root|Pelvis|Thigh|Shin|Foot)/;
  for (const clip of clips) {
    for (const layer of ['lower', 'upper']) {
      const part = new AnimationClip(
        `${clip.name}-${layer}`,
        clip.duration,
        clip.tracks.filter((t) => lower.test(t.name) === (layer === 'lower')),
      );
      actions.set(part.name, mixer.clipAction(part));
    }
    actions.set(clip.name, mixer.clipAction(clip));
  }
  let upper = null,
    legs = null,
    overlay = null,
    full = null,
    priority = '',
    attackSeq = 0,
    actionSeq = 0,
    shown = 'Idle';
  function stopAll() {
    mixer.stopAllAction();
    stops.clear();
    upper = legs = overlay = full = null;
    priority = '';
  }
  function play(name, repeat = false, clamp = !repeat) {
    const action = actions.get(name);
    if (!action) return null;
    stops.delete(action);
    action
      .stopFading()
      .reset()
      .setEffectiveWeight(1)
      .setEffectiveTimeScale(1)
      .setLoop(repeat ? LoopRepeat : LoopOnce, repeat ? Infinity : 1);
    action.clampWhenFinished = clamp;
    action.play();
    return action;
  }
  function layer(which, name, repeat, fade, phase) {
    const previous = which === 'upper' ? upper : legs;
    if (previous === actions.get(name) && repeat && previous.isRunning()) return previous;
    const next = play(name, repeat);
    if (!next) return previous;
    if (phase !== undefined && repeat) next.time = phase % next.getClip().duration;
    if (previous && previous !== next && fade > 0) {
      next.crossFadeFrom(previous, fade, false);
      stops.set(previous, fade);
    } else if (previous && previous !== next) previous.stop();
    if (which === 'upper') upper = next;
    else legs = next;
    return next;
  }
  function base(p) {
    const speed = Math.hypot(p.vx ?? 0, p.vz ?? 0),
      dot = (p.vx ?? 0) * p.aimX + (p.vz ?? 0) * p.aimZ,
      cross = (p.vx ?? 0) * p.aimZ - (p.vz ?? 0) * p.aimX;
    const next =
      speed < 0.15
        ? 'Idle'
        : Math.abs(dot) > speed * 0.6
          ? dot > 0
            ? 'RunForward'
            : 'RunBackward'
          : cross > 0
            ? 'StrafeLeft'
            : 'StrafeRight';
    const presentation = FIGHTERS[characterId].presentation;
    if (presentation.empoweredIdle && next === 'Idle' && p.ultimateUntil > (p.now ?? 0))
      return presentation.empoweredIdle;
    const prefix =
      presentation.hiddenWeaponState && readActorState(p, presentation.hiddenWeaponState)
        ? (presentation.locomotionPrefix ?? '')
        : '';
    return actions.has(`${prefix}${next}`) ? `${prefix}${next}` : next;
  }
  function startOverlay(name, p) {
    if (!actions.has(`${name}-upper`)) return;
    full?.stop();
    full = null;
    const motion = base(p);
    const action = layer('upper', `${name}-upper`, false, BLEND_IN);
    const standing = Math.hypot(p.vx ?? 0, p.vz ?? 0) < 0.15;
    // Keep an already running leg cycle through moving attacks.
    layer('lower', `${standing ? name : motion}-lower`, !standing, BLEND_IN);
    overlay = { name, action, lower: standing ? legs : null };
    shown = name;
  }
  return {
    mixer,
    actions,
    get clipName() {
      return shown;
    },
    // Keep bindings reusable across React StrictMode cleanup.
    stop() {
      stopAll();
      attackSeq = actionSeq = 0;
      shown = 'Idle';
    },
    update(p, delta) {
      const dt = Math.min(delta, 0.1);
      const hard = !p.alive
        ? 'Knockout'
        : p.stunUntil > (p.now ?? 0)
          ? 'Stunned'
          : p.charge
            ? p.actionName === 'ChargeStart'
              ? 'ChargeStart'
              : 'ChargeLoop'
            : p.leap
              ? p.actionName === 'UltimateTakeoff'
                ? 'UltimateTakeoff'
                : 'UltimateAir'
              : '';
      if (hard) {
        if (priority !== hard) {
          stopAll();
          priority = hard;
          full = play(hard, ['Stunned', 'ChargeLoop', 'UltimateAir'].includes(hard), true);
          shown = hard;
        }
        attackSeq = p.attackSeq ?? 0;
        actionSeq = p.actionSeq ?? 0;
      } else {
        if (priority) stopAll();
        if ((!p.attackSeq && attackSeq) || (!p.actionSeq && actionSeq)) {
          stopAll();
          attackSeq = p.attackSeq ?? 0;
          actionSeq = p.actionSeq ?? 0;
        }
        if (p.actionSeq && p.actionSeq !== actionSeq) {
          actionSeq = p.actionSeq;
          startOverlay(p.actionName, p);
        }
        if (p.attackSeq && p.attackSeq !== attackSeq) {
          attackSeq = p.attackSeq;
          startOverlay(p.attackName || FIGHTERS[characterId]?.attack.animations[0], p);
        }
        const next = base(p),
          moving = Math.hypot(p.vx ?? 0, p.vz ?? 0) >= 0.15;
        if (overlay) {
          if (moving || legs !== overlay.lower) layer('lower', `${next}-lower`, true, BLEND_IN);
          // Blend while the final pose is still contributing. Clamping prevents
          // a one-frame bind-pose flash if a low-FPS frame skips the threshold.
          if (
            overlay.action.time >= Math.max(0, overlay.action.getClip().duration - RECOVERY) ||
            !overlay.action.isRunning()
          ) {
            overlay = null;
            const phase = legs?.getClip().name === `${next}-lower` ? legs.time : 0;
            layer('lower', `${next}-lower`, true, RECOVERY, phase);
            layer('upper', `${next}-upper`, true, RECOVERY, phase);
            shown = next;
          }
        } else {
          layer('lower', `${next}-lower`, true, BLEND_IN);
          layer('upper', `${next}-upper`, true, BLEND_IN, legs?.time);
          shown = next;
        }
      }
      mixer.update(dt);
      for (const [action, remaining] of stops) {
        if (remaining > dt) stops.set(action, remaining - dt);
        else {
          if (action !== upper && action !== legs && action !== full) action.stop();
          stops.delete(action);
        }
      }
    },
  };
}
