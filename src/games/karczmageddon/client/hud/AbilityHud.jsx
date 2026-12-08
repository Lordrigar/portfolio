import { FIGHTERS } from '../../shared/index.ts';
import { abilityReady } from '../input/ability-input.mjs';
import AbilityButton from './AbilityButton.jsx';
import UltimateMeter from './UltimateMeter.jsx';
import { ultimateMeterState } from './ultimate-meter.mjs';

export default function AbilityControls({ controls, playerRef, me, kit, now, enabled }) {
  const blocked = !enabled
    ? 'RECONNECTING'
    : !me.alive
      ? 'KNOCKED OUT'
      : me.stunUntil > now
        ? 'STUNNED'
        : null;
  const state = ultimateMeterState(me, now);
  const button = (kind) => {
    const ability = FIGHTERS[me.character].abilities[kind];
    return (
      <AbilityButton
        kind={kind}
        character={me.character}
        progress={ability.progress(me, now, kind)}
        counter={ability.counter(me, now, kind)}
        controls={controls}
        playerRef={playerRef}
        range={ability.range}
        title={kind === 'skill' ? kit.skill : kit.ultimate}
        status={blocked ?? ability.status(me, now, kind, controls.aiming === kind)}
        locked={Boolean(blocked)}
        available={abilityReady(me, kind, now, enabled) && !controls.isAbilityPending(kind)}
        active={kind === 'ult' && state.phase === 'active'}
      />
    );
  };
  return (
    <div className="ka-abilities" aria-label="Abilities">
      <div className="ka-skill-slot">{button('skill')}</div>
      <div className="ka-ultimate-slot" data-state={state.phase} data-blocked={Boolean(blocked)}>
        {button('ult')}
        <UltimateMeter title={kit.ultimate} state={state} blocked={blocked} />
      </div>
    </div>
  );
}
