import { touchAimResponse } from '../input/aim-response.ts';
import { useEffect, useRef } from 'react';
import { AbilityIcon } from './HudIcon.jsx';

export default function AbilityButton({
  kind,
  controls,
  playerRef,
  range,
  title,
  status,
  locked,
  available,
  character,
  progress,
  counter,
  active = false,
}) {
  const pointer = useRef(null),
    origin = useRef(null),
    canceled = useRef(false),
    button = useRef(null);
  useEffect(
    () =>
      controls.onAbilityRejected((rejected) => {
        if (rejected !== kind || !button.current) return;
        button.current.classList.remove('ka-ability-rejected');
        void button.current.offsetWidth; // Restart feedback on repeated attempts.
        button.current.classList.add('ka-ability-rejected');
      }),
    [controls, kind],
  );
  return (
    <button
      ref={button}
      className={`ka-ability ka-${kind}`}
      aria-label={title}
      aria-disabled={!available}
      aria-description={status}
      title={`${title} · ${status}`}
      disabled={locked}
      data-ready={available}
      data-active={active}
      onAnimationEnd={(event) => {
        if (event.animationName === 'ka-ability-reject')
          event.currentTarget.classList.remove('ka-ability-rejected');
      }}
      onKeyDown={(event) => {
        if (['Enter', ' '].includes(event.key)) {
          event.preventDefault();
          if (!event.repeat) controls.begin(kind);
        }
      }}
      onKeyUp={(event) => {
        if (['Enter', ' '].includes(event.key)) {
          event.preventDefault();
          controls.finish(kind);
        }
      }}
      onClick={(event) => {
        if (event.detail === 0 && controls.begin(kind)) controls.finish(kind);
      }}
      onPointerDown={(event) => {
        event.preventDefault();
        if (pointer.current !== null || !controls.begin(kind)) return;
        pointer.current = event.pointerId;
        origin.current = { x: event.clientX, y: event.clientY };
        canceled.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
        controls.targetScreen(0, 0, playerRef.current, range);
      }}
      onPointerMove={(event) => {
        if (pointer.current !== event.pointerId) return;
        const dx = event.clientX - origin.current.x,
          dz = event.clientY - origin.current.y,
          length = Math.hypot(dx, dz);
        canceled.current = length > 180;
        const aim = touchAimResponse.sample(dx, dz);
        controls.targetScreen(aim.x, aim.z, playerRef.current, range);
      }}
      onPointerUp={(event) => {
        if (pointer.current !== event.pointerId) return;
        pointer.current = null;
        if (canceled.current) {
          if (controls.aiming === kind) controls.aiming = null;
        } else controls.finish(kind);
      }}
      onPointerCancel={(event) => {
        if (pointer.current !== event.pointerId) return;
        pointer.current = null;
        if (controls.aiming === kind) controls.aiming = null;
      }}
      onLostPointerCapture={(event) => {
        if (pointer.current === event.pointerId) {
          pointer.current = null;
          if (controls.aiming === kind) controls.aiming = null;
        }
      }}
    >
      <svg className="ka-ability-ring" viewBox="0 0 64 64" aria-hidden="true">
        <circle className="ka-ring-track" cx="32" cy="32" r="28" />
        <circle
          className="ka-ring-progress"
          cx="32"
          cy="32"
          r="28"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - Math.max(0, Math.min(1, progress)) * 100}
        />
      </svg>
      <AbilityIcon character={character} kind={kind} />
      <span className="ka-ability-counter" aria-hidden="true">
        {counter}
      </span>
      <b className="ka-ability-key">{kind === 'skill' ? 'E' : 'Q'}</b>
      <span className="ka-ability-name">{title}</span>
      <small className="ka-ability-status">{status}</small>
    </button>
  );
}
