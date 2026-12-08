import { useState } from 'react';
export default function BotControls({ network, room, team, disabled }) {
  const [selected, setSelected] = useState('');
  const available = room.catalog.characters.filter(
    (c) => !room.players.some((p) => p.character === c.id),
  );
  const character = available.some((c) => c.id === selected) ? selected : '';
  const name = team === 0 ? 'Blue' : 'Amber';
  return (
    <div className="ka-bot-controls">
      <select
        aria-label={`${name} bot character`}
        value={character}
        disabled={disabled || !available.length}
        onChange={(event) => setSelected(event.target.value)}
      >
        <option value="">Auto character</option>
        {available.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={disabled || !available.length}
        onClick={() =>
          network.request('room:bot:add', { team, ...(character ? { character } : {}) })
        }
        aria-label={`Add bot to ${name} team`}
      >
        + Add bot
      </button>
    </div>
  );
}
