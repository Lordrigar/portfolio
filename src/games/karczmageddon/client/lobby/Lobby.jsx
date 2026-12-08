import { useEffect, useRef, useState } from 'react';
import { CatalogStatus } from '../network/useGameCatalog.jsx';
import LobbyTeams from './LobbyTeams.jsx';
function Picks({ catalog, value, onChange, taken = [], disabled = false }) {
  return (
    <div className="ka-picks" role="group" aria-label="Character selection">
      {catalog.characters.map((f) => (
        <button
          key={f.id}
          className={`ka-pick ka-pick-${f.id}`}
          aria-pressed={value === f.id}
          disabled={disabled || taken.includes(f.id)}
          onClick={() => {
            if (value !== f.id) onChange(f.id);
          }}
        >
          <span className="ka-portrait" aria-hidden="true">
            <img src={f.portrait} alt="" width="512" height="512" />
          </span>
          <span>
            <strong>{f.name}</strong>
            <small>{taken.includes(f.id) ? 'Taken' : f.role}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
function CharacterNote({ catalog, character }) {
  const f = catalog.characters.find((f) => f.id === character);
  return f ? (
    <div className="ka-character-note">
      <strong>
        {f.name} · {f.role}
      </strong>
      <p>{f.copy.intro}</p>
      <small>
        E · {f.kit.skill} &nbsp; Q · {f.kit.ultimate}
      </small>
    </div>
  ) : null;
}
function MatchSettings({ catalog, settings, onChange, disabled = false }) {
  return (
    <>
      <label>
        Round length
        <select
          aria-label="Round length"
          disabled={disabled}
          value={settings.roundMinutes}
          onChange={(e) => onChange({ ...settings, roundMinutes: Number(e.target.value) })}
        >
          {catalog.settings.roundMinutes.map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? 'minute' : 'minutes'}
            </option>
          ))}
        </select>
      </label>
      <label>
        First to
        <select
          aria-label="First to"
          disabled={disabled}
          value={settings.wins}
          onChange={(e) => onChange({ ...settings, wins: Number(e.target.value) })}
        >
          {catalog.settings.wins.map((n) => (
            <option key={n} value={n}>
              {n} round {n === 1 ? 'win' : 'wins'}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
function ModeOptions({ catalog, count = 0 }) {
  return catalog.modes.map((m) => (
    <option key={m.id} value={m.id} disabled={count > m.capacity}>
      {m.name}
    </option>
  ));
}
function MapOptions({ catalog, mode }) {
  return catalog.maps
    .filter((map) => catalog.modes.find((m) => m.id === mode)?.mapIds.includes(map.id))
    .map((map) => (
      <option key={map.id} value={map.id}>
        {map.name}
      </option>
    ));
}
function VisibilityOptions({ catalog }) {
  return catalog.settings.visibilities.map((v) => (
    <option key={v.id} value={v.id}>
      {v.name}
    </option>
  ));
}
export function PlayMenu({
  network,
  nickname,
  setNickname,
  character,
  setCharacter,
  code,
  setCode,
  guide,
}) {
  const catalog = network.catalog;
  const [settings, setSettings] = useState(null),
    [mapId, setMapId] = useState('');
  const [mode, setMode] = useState(''),
    [visibility, setVisibility] = useState('public');
  const current = useRef(network);
  current.current = network;
  // Child effects run before the network owner's effect; defer the first query
  // until its socket has been initialized, including StrictMode remounts.
  useEffect(() => {
    const first = setTimeout(() => void current.current.discover(), 0);
    const timer = setInterval(() => void current.current.discover(), 5000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (catalog) setSettings(catalog.settings.defaults);
  }, [catalog]);
  if (!catalog)
    return (
      <section className="ka-dialog" aria-label="Play menu">
        <CatalogStatus error={network.catalogError} retry={network.refreshCatalog} />
      </section>
    );
  if (!catalog.characters.length || !catalog.modes.length || !catalog.maps.length)
    return (
      <section className="ka-dialog" aria-label="Play menu">
        <p>No playable content is enabled for this client.</p>
      </section>
    );
  const selected = catalog.characters.some((f) => f.id === character)
    ? character
    : catalog.characters[0].id;
  const selectedMode = catalog.modes.some((m) => m.id === mode)
    ? mode
    : catalog.settings.defaultMode;
  const selectedMap = catalog.modes.find((m) => m.id === selectedMode).mapIds.includes(mapId)
    ? mapId
    : catalog.modes.find((m) => m.id === selectedMode).mapIds[0];
  const matchSettings = settings ?? catalog.settings.defaults;
  const join = async (room) => {
    const details = room ?? (await network.inspectRoom(code));
    if (!details) return;
    const pick =
      details.characters.includes(selected) && !details.taken.includes(selected)
        ? selected
        : details.characters.find((id) => !details.taken.includes(id));
    if (!pick) return;
    setCharacter(pick);
    network.request('room:join', { code: details.code, nickname, character: pick });
  };
  return (
    <section className="ka-dialog ka-hub" aria-label="Play menu">
      <div className="ka-hub-intro">
        <p className="ka-kicker">{catalog.characters.length} LEGENDS. ONE TAVERN.</p>
        <h2>Pick your trouble.</h2>
        <p>{catalog.game.description}</p>
        {guide}
      </div>
      <div className="ka-hub-grid">
        <div className="ka-panel">
          <label>
            Nickname
            <input
              aria-label="Nickname"
              maxLength={18}
              placeholder="Guest"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
          </label>
          <Picks
            catalog={catalog}
            value={selected}
            onChange={setCharacter}
            disabled={network.busy}
          />
          <CharacterNote catalog={catalog} character={selected} />
          <button
            disabled={network.busy}
            onClick={() =>
              network.request('room:practice', {
                nickname,
                character: selected,
                mode: selectedMode,
                mapId: selectedMap,
              })
            }
          >
            Practice solo
          </button>
        </div>
        <div className="ka-panel">
          <h3>Make it a gathering</h3>
          <div className="ka-settings">
            <label>
              Match format
              <select
                aria-label="Match format"
                value={selectedMode}
                onChange={(e) => setMode(e.target.value)}
              >
                <ModeOptions catalog={catalog} />
              </select>
            </label>
            <label>
              Room visibility
              <select
                aria-label="Room visibility"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
              >
                <VisibilityOptions catalog={catalog} />
              </select>
            </label>
            <label>
              Map
              <select
                aria-label="Map"
                value={selectedMap}
                onChange={(e) => setMapId(e.target.value)}
              >
                <MapOptions catalog={catalog} mode={selectedMode} />
              </select>
            </label>
            <MatchSettings
              catalog={catalog}
              settings={matchSettings}
              onChange={setSettings}
              disabled={network.busy}
            />
          </div>
          <button
            className="ka-primary"
            disabled={network.busy}
            onClick={() =>
              network.request('room:create', {
                nickname,
                character: selected,
                mode: selectedMode,
                mapId: selectedMap,
                visibility,
                settings: matchSettings,
              })
            }
          >
            Create room
          </button>
          <div className="ka-divider">HAVE AN INVITE?</div>
          <div className="ka-join">
            <input
              aria-label="Room code"
              placeholder="ROOM CODE"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
            <button disabled={network.busy || code.length !== 6} onClick={() => join()}>
              Join
            </button>
          </div>
          <div className="ka-room-heading">
            <h3>Open tables</h3>
            <button disabled={network.discovering} onClick={() => network.discover()}>
              Refresh rooms
            </button>
          </div>
          <p className="ka-muted">
            Public rooms waiting for players. Character picks can change inside.
          </p>
          <div className="ka-discovery" aria-live="polite">
            {network.publicRooms.length ? (
              network.publicRooms.map((r) => (
                <button
                  className="ka-public-room"
                  key={r.code}
                  disabled={network.busy}
                  onClick={() => join(r)}
                  aria-label={`Join ${r.host}'s ${r.mode} room`}
                >
                  <span>
                    <strong>{r.host}'s table</strong>
                    <small>
                      {r.mode} · {r.mapName} · {r.players}/{r.capacity} players ·{' '}
                      {r.settings.roundMinutes} min · First to {r.settings.wins}
                    </small>
                  </span>
                  <b>Join</b>
                </button>
              ))
            ) : (
              <p>
                {network.discovering
                  ? 'Looking for open tables…'
                  : 'No public rooms yet. Create the first one.'}
              </p>
            )}
          </div>
          {network.discoveryError && (
            <p role="status" className="ka-error">
              {network.discoveryError}
            </p>
          )}
        </div>
      </div>
      {network.error && (
        <p className="ka-error" role="alert">
          {network.error}
        </p>
      )}
    </section>
  );
}
export function RoomLobby({ network, room, me, guide }) {
  const catalog = room.catalog;
  const [copied, setCopied] = useState(false);
  const isHost = room.hostId === me?.id,
    invite = `${location.origin}/games/karczmageddon/?room=${room.code}`;
  useEffect(() => setCopied(false), [room.code]);
  return (
    <section className="ka-dialog ka-lobby" aria-label="Room lobby">
      <div className="ka-lobby-heading">
        <div>
          <p className="ka-kicker">
            {room.visibility.toUpperCase()} · {room.mode}
          </p>
          <h2>Table {room.code}</h2>
        </div>
        {guide}
      </div>
      <div className="ka-room-code">
        <input
          aria-label="Invite link"
          readOnly
          value={invite}
          onFocus={(e) => e.target.select()}
        />
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(invite);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? 'Copied' : 'Copy invite'}
        </button>
      </div>
      {isHost && (
        <details className="ka-lobby-settings">
          <summary>Room settings</summary>
          <div className="ka-settings">
            <label>
              Match format
              <select
                aria-label="Match format"
                disabled={network.busy}
                value={room.mode}
                onChange={(e) =>
                  network.request('room:settings', {
                    mode: e.target.value,
                    visibility: room.visibility,
                  })
                }
              >
                <ModeOptions catalog={catalog} count={room.players.length} />
              </select>
            </label>
            <label>
              Room visibility
              <select
                aria-label="Room visibility"
                disabled={network.busy}
                value={room.visibility}
                onChange={(e) =>
                  network.request('room:settings', { mode: room.mode, visibility: e.target.value })
                }
              >
                <VisibilityOptions catalog={catalog} />
              </select>
            </label>
            <label>
              Map
              <select
                aria-label="Map"
                disabled={network.busy}
                value={room.mapId}
                onChange={(e) =>
                  network.request('room:settings', {
                    mode: room.mode,
                    visibility: room.visibility,
                    mapId: e.target.value,
                  })
                }
              >
                <MapOptions catalog={catalog} mode={room.mode} />
              </select>
            </label>
            <MatchSettings
              catalog={catalog}
              settings={room.settings}
              disabled={network.busy}
              onChange={(settings) =>
                network.request('room:settings', {
                  mode: room.mode,
                  visibility: room.visibility,
                  settings,
                })
              }
            />
          </div>
        </details>
      )}
      <LobbyTeams network={network} room={room} me={me} />
      <div className="ka-pick-heading">
        <h3>Your character</h3>
      </div>
      <Picks
        catalog={catalog}
        value={me?.character}
        disabled={network.busy}
        taken={room.players.filter((p) => p.id !== me?.id).map((p) => p.character)}
        onChange={(character) => network.request('room:select', { character })}
      />
      <CharacterNote catalog={catalog} character={me?.character} />
      <div className="ka-lobby-footer">
        <div role="status">
          <strong>{room.startProblem || 'Everyone is ready. Let the host start!'}</strong>
          <small>
            {room.settings.roundMinutes}-minute rounds · First to {room.settings.wins} · no respawns
            · changes reset readiness
          </small>
        </div>
        <div className="ka-lobby-actions">
          <button
            className={me?.ready ? '' : 'ka-primary'}
            disabled={network.busy || me?.team === null || network.status !== 'connected'}
            onClick={() => network.request('room:ready')}
          >
            {me?.ready ? 'Cancel ready' : 'Ready up'}
          </button>
          {isHost ? (
            <button
              className="ka-primary"
              disabled={
                network.busy || Boolean(room.startProblem) || network.status !== 'connected'
              }
              onClick={() => network.request('room:start')}
            >
              Start match
            </button>
          ) : (
            <span className="ka-muted">The host starts the match.</span>
          )}
        </div>
      </div>
      <details>
        <summary>Controls</summary>
        <p>
          WASD / arrows to move. Hold click to aim, release to attack. Hold E / Q to aim, release to
          cast; Escape cancels. On phones, drag Move; hold Aim &amp; fire to target and release to
          attack once. Drag ability buttons to target.
        </p>
        <p>
          New arrivals wait in the lobby until they choose a team or the host assigns one. Team
          brawls can start with 1–2 players per team, including 2v1, once everyone present is ready.
          The host can add bots to free team slots; bots are always ready. Remove a bot to make room
          for a friend. To swap full teams, return a player to the lobby first. If the host leaves,
          a connected player becomes host.
        </p>
      </details>
      {network.error && (
        <p className="ka-error" role="alert">
          {network.error}
        </p>
      )}
    </section>
  );
}
