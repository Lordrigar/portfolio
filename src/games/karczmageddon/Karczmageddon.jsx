import WorldPickups from './client/pickups/WorldPickups.jsx';
import PickupHud from './client/pickups/PickupHud.jsx';
import './styles/pickups.css';
import AbilityControls from './client/hud/AbilityHud.jsx';
import { SynthwaveScene } from '../../SynthwaveLanding.jsx';
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PCFShadowMap } from 'three';
import { Link } from 'react-router-dom';
import { PlayMenu, RoomLobby } from './client/lobby/Lobby.jsx';
import PracticeHud from './client/hud/PracticeHud.jsx';
import { HudIcon } from './client/hud/HudIcon.jsx';
import PerformanceSampler from './client/telemetry/PerformanceSampler.jsx';
import Arena from './client/scene/Arena.jsx';
import TargetPreview from './client/scene/TargetPreview.jsx';
import WorldEffects from './client/effects/WorldEffects.jsx';
import Combatant from './client/actors/Combatant.jsx';
import { MouseAim, TouchControls, useArenaControls } from './client/input/controls.jsx';
import { useNetworkArena } from './client/network/useNetworkArena.jsx';
import { startProblem } from './shared/match/lobby.mjs';
import { SPAWNS } from './shared/world/map.mjs';
import './styles/game.css';
import './styles/mobile-hud.css';
import './styles/ability-hud.css';
export default function Karczmageddon() {
  const [character, setCharacter] = useState('fox'),
    [touch, setTouch] = useState(false);
  const [nickname, setNickname] = useState(''),
    [code, setCode] = useState(() => new URLSearchParams(location.search).get('room') ?? '');
  const controls = useArenaControls();
  const network = useNetworkArena(controls);
  const player = useRef({ ...SPAWNS[0] });
  const room = network.room;
  const catalog = room?.catalog ?? network.catalog;
  useEffect(() => {
    if (catalog?.characters.length && !catalog.characters.some((f) => f.id === character))
      setCharacter(catalog.characters[0].id);
  }, [catalog, character]);
  const fighterInfo = (id) => catalog?.characters.find((c) => c.id === id);
  const ownRef = room ? (network.entities.get(network.playerId) ?? player) : player;
  const guide = (
    <div className="ka-page-links">
      <Link
        className="ka-guide-link"
        to="/games/karczmageddon/about/"
        target="_blank"
        rel="noopener noreferrer"
      >
        About the game
      </Link>
      <Link
        className="ka-guide-link"
        to="/games/karczmageddon/characters/"
        target="_blank"
        rel="noopener noreferrer"
      >
        Characters &amp; skills
      </Link>
    </div>
  );
  const pick = (
    <label>
      Character
      <select
        aria-label="Character"
        value={room?.practice ? (room.players[0]?.character ?? character) : character}
        disabled={network.busy}
        onChange={(event) => {
          event.currentTarget.blur();
          setCharacter(event.target.value);
          if (room?.practice) network.request('room:select', { character: event.target.value });
        }}
      >
        {(catalog?.characters ?? []).map(({ id, ...fighter }) => (
          <option value={id} key={id}>
            {fighter.name} · {fighter.role}
          </option>
        ))}
      </select>
    </label>
  );
  const me = room?.players.find((p) => p.id === network.playerId);
  const viewTeam = me?.team ?? 0;
  useLayoutEffect(() => {
    controls.configure(
      room?.phase === 'playing' &&
        network.status === 'connected' &&
        Boolean(me?.alive) &&
        !(me?.stunUntil > room?.now),
      me?.team ?? 0,
    );
    controls.syncAbilities(
      me,
      room?.now ?? 0,
      room?.phase === 'playing' && network.status === 'connected',
    );
  }, [controls, me, room?.now, room?.phase, network.status]);
  const inMatch = room && !room.practice && room.phase !== 'lobby';
  const seconds = (deadline) => Math.max(0, Math.ceil((deadline - room.now) / 1000));
  const clock = (deadline) => {
    const time = seconds(deadline);
    return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
  };
  const winnerName = (team) =>
    room.mode === '2v2'
      ? team === 0
        ? 'Blue team'
        : 'Amber team'
      : (room.players.find((p) => p.team === team)?.nickname ?? `Team ${team + 1}`);
  const rematchProblem =
    room?.phase === 'results'
      ? startProblem({ ...room, players: room.players.map((p) => ({ ...p, ready: true })) })
      : '';
  const resultTitle =
    room?.winner === null
      ? 'Match drawn'
      : room?.winner === me?.team
        ? 'Victory. Drinks on you!'
        : `${room ? winnerName(room.winner) : ''} wins`;

  return (
    <main
      className="ka-game"
      data-playing={Boolean(room && ['countdown', 'playing', 'round-result'].includes(room.phase))}
      data-aiming={Boolean(controls.aiming || controls.mouseAiming || controls.touchAiming)}
    >
      <header className="ka-header">
        {room ? (
          <button
            aria-label={room.practice ? 'Menu' : 'Leave room'}
            disabled={network.busy}
            onClick={() => network.request('room:leave')}
          >
            <HudIcon name="back" />
            <span>{room.practice ? 'Menu' : 'Leave room'}</span>
          </button>
        ) : (
          <Link to="/games/">All games</Link>
        )}
        <h1 className="neon-title">{catalog?.game.name ?? 'Karczmageddon'}</h1>
        <button
          aria-label="Touch controls"
          aria-pressed={touch}
          onClick={() => setTouch((value) => !value)}
        >
          <HudIcon name="controls" />
          <span>Touch controls</span>
        </button>
      </header>
      {(!room || room.phase === 'lobby' || room.phase === 'results') && (
        <div className="ka-synth-backdrop">
          <SynthwaveScene />
        </div>
      )}
      <div className="ka-world">
        <Canvas
          frameloop={
            !room || room.phase === 'lobby' || room.phase === 'results' ? 'demand' : 'always'
          }
          orthographic
          shadows={{ type: PCFShadowMap }}
          dpr={[1, 1.5]}
          camera={{ position: [0, 27, 19], near: 0.1, far: 100 }}
        >
          <PerformanceSampler telemetry={network.telemetry} />
          <Arena playerRef={ownRef} team={viewTeam} map={room?.map} />
          <WorldPickups
            pickups={room?.phase === 'playing' || room?.phase === 'countdown' ? room.pickups : []}
          />
          <MouseAim controls={controls} playerRef={ownRef} />
          <Suspense fallback={null}>
            {me && room?.phase === 'playing' && (
              <TargetPreview controls={controls} playerRef={ownRef} character={me.character} />
            )}
            <WorldEffects
              localPlayerId={network.playerId}
              snapshot={room}
              receivedAt={network.latest.current?.at ?? performance.now()}
            />
            {room
              ? room.players
                  .filter((p) => p.visible !== false && network.entities.has(p.id))
                  .map((p) => (
                    <Combatant
                      key={`${p.id}-${p.character}`}
                      characterId={p.character}
                      entityRef={network.entities.get(p.id)}
                      team={p.team}
                      allied={p.team === me?.team}
                      local={p.id === network.playerId}
                    />
                  ))
              : null}
          </Suspense>
        </Canvas>
      </div>
      {!room && (
        <PlayMenu
          network={network}
          nickname={nickname}
          setNickname={setNickname}
          character={character}
          setCharacter={setCharacter}
          code={code}
          setCode={setCode}
          guide={guide}
        />
      )}
      {room?.phase === 'lobby' && <RoomLobby network={network} room={room} me={me} guide={guide} />}
      {inMatch && (
        <div className="ka-match-label">
          Round {room.round} · {room.scores.join(' : ')}
          <span>
            {room.phase === 'playing'
              ? `${clock(room.roundEndsAt)} · First to ${room.settings.wins}`
              : `First to ${room.settings.wins} round wins`}
          </span>
        </div>
      )}
      {inMatch && room.phase !== 'results' && (
        <div className="ka-health-hud">
          {[me?.team ?? 0, 1 - (me?.team ?? 0)].map((team) => (
            <div key={team} className={team === me?.team ? 'ka-own-health' : ''}>
              {room.players
                .filter((p) => p.team === team)
                .map((p) => (
                  <div
                    className="ka-team-health"
                    key={p.id}
                    role="group"
                    aria-label={`${p.nickname} · ${fighterInfo(p.character)?.name}${team === me?.team ? `, ${Math.ceil(p.hp)} HP` : ''}`}
                  >
                    <img
                      className="ka-roster-avatar"
                      src={fighterInfo(p.character)?.portrait}
                      alt={fighterInfo(p.character)?.name}
                      width="26"
                      height="32"
                    />
                    <strong>
                      {p.nickname}
                      {p.bot ? ' · BOT' : ''}
                    </strong>
                    <span className="ka-roster-detail">
                      {team !== me?.team ? (
                        fighterInfo(p.character)?.name
                      ) : (
                        <>
                          {Math.ceil(p.hp)} / {p.maxHp}
                          {p.shield > 0 ? ` + ${Math.ceil(p.shield)} shield` : ''}
                          {p.stunUntil > room.now ? ' · Stunned' : ''}
                          {p.concealed ? ' · Bush cover' : ''}
                          {p.poisonUntil > room.now ? ' · Poisoned' : ''}
                          {!p.alive ? ' · Knocked out' : ''}
                        </>
                      )}
                    </span>
                    {team === me?.team && (
                      <span className="ka-roster-number">{p.alive ? Math.ceil(p.hp) : 'KO'}</span>
                    )}
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
      {room?.phase === 'countdown' && (
        <div className="ka-round-banner" role="status">
          <strong>Round {room.round}</strong>
          <b>{seconds(room.phaseEndsAt)}</b>
          <span>Get ready · full health, fresh arena</span>
        </div>
      )}
      {room?.phase === 'round-result' && (
        <div className="ka-round-banner" role="status">
          <strong>
            {room.roundWinner === null
              ? 'Round drawn'
              : `${winnerName(room.roundWinner)} takes the round`}
          </strong>
          <span>
            {room.reason === 'round-timeout'
              ? 'Time expired. No point awarded.'
              : room.reason === 'simultaneous'
                ? 'Double knockout. No point awarded.'
                : 'Eliminated. No respawns this round.'}
          </span>
          <b>{seconds(room.phaseEndsAt)}</b>
          <span>Next round starts shortly</span>
        </div>
      )}
      {room?.phase === 'results' && (
        <section className="ka-dialog" aria-label="Match results">
          <p className="ka-kicker">TAVERN VERDICT</p>
          <h2>{resultTitle}</h2>
          <p className="ka-final-score">{room.scores.join(' : ')}</p>
          <p>
            {room.reason === 'forfeit'
              ? 'A player left or did not reconnect in time.'
              : room.reason === 'match-timeout'
                ? 'Match time limit reached. Highest round score wins; equal scores draw.'
                : `First to ${room.settings.wins} round wins.`}
          </p>
          <button
            className="ka-primary"
            disabled={
              network.busy ||
              Boolean(rematchProblem) ||
              room.rematchVotes.includes(network.playerId)
            }
            onClick={() => network.request('room:rematch')}
          >
            {room.rematchVotes.includes(network.playerId)
              ? 'Ready for rematch'
              : `Ready for rematch (${room.rematchVotes.length}/${room.players.filter((p) => !p.bot).length})`}
          </button>
          {room.hostId === network.playerId ? (
            <>
              <button
                className="ka-primary"
                disabled={network.busy || Boolean(room.startProblem)}
                onClick={() => network.request('room:start')}
              >
                Start rematch
              </button>
              <button disabled={network.busy} onClick={() => network.request('room:return')}>
                Back to lobby
              </button>
            </>
          ) : (
            <p>The host can start a rematch or return everyone to the lobby.</p>
          )}
          {network.error && (
            <p className="ka-error" role="alert">
              {network.error}
            </p>
          )}
        </section>
      )}
      {room && network.status !== 'connected' && (
        <div className="ka-reconnect" role="status">
          Reconnecting… Your spot is held for 15 seconds.
        </div>
      )}
      {room?.practice && (
        <PracticeHud player={me}>
          {pick}
          <strong>
            {Math.ceil(me?.hp ?? 0)} HP{me?.shield > 0 ? ` + ${Math.ceil(me.shield)} shield` : ''} ·{' '}
            {me?.concealed
              ? 'Bush cover · nearby enemies can spot you; attacks expose allies'
              : 'Visible · bushes hide you from enemies'}
          </strong>
          <span className="ka-practice-instructions">
            WASD move · mouse aim · hold click to aim, release to attack · hold E/Q, release to cast
            · Esc cancel
          </span>
          <button disabled={network.busy} onClick={() => network.request('practice:refill')}>
            Refill abilities
          </button>
          {guide}
          {network.error && (
            <p className="ka-error" role="alert">
              {network.error}
            </p>
          )}
        </PracticeHud>
      )}
      {me && room?.phase === 'playing' && (
        <AbilityControls
          controls={controls}
          playerRef={ownRef}
          me={me}
          kit={catalog.characters.find((f) => f.id === me.character).kit}
          now={room.now}
          enabled={network.status === 'connected'}
        />
      )}
      {me && room?.phase === 'playing' && (
        <PickupHud pickups={room.pickups} player={me} now={room.now} />
      )}
      {room?.phase === 'playing' && <TouchControls controls={controls} visible={touch} />}
    </main>
  );
}
