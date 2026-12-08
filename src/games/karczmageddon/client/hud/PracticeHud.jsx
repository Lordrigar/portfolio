import { useId, useState } from 'react';
import { FIGHTERS } from '../../shared/index.ts';
import { HudIcon } from './HudIcon.jsx';

export default function PracticeHud({ player, children }) {
  const [expanded, setExpanded] = useState(false),
    id = useId();
  const fighter = FIGHTERS[player?.character ?? 'fox'];
  return (
    <section className="ka-practice" aria-label="Practice overview" data-expanded={expanded}>
      <button
        className="ka-practice-toggle"
        aria-label={`Practice controls for ${fighter.name}`}
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((value) => !value)}
      >
        <img
          src={`/games/karczmageddon/portraits/${player?.character ?? 'fox'}.png`}
          alt=""
          width="32"
          height="40"
        />
        <span>
          {fighter.name}
          <strong>
            {Math.ceil(player?.hp ?? 0)} HP
            {player?.shield > 0 ? ` +${Math.ceil(player.shield)}` : ''}
          </strong>
        </span>
        <HudIcon name="settings" />
      </button>
      <div className="ka-practice-details" id={id}>
        {children}
      </div>
    </section>
  );
}
