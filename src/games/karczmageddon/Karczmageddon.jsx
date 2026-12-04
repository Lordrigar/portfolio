import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PCFShadowMap } from 'three';
import { Link } from 'react-router-dom';
import Arena from './client/Arena.jsx';
import WorldEffects from './client/WorldEffects.jsx';
import { stepCombat } from './shared/combat.mjs';
import Combatant from './client/Combatant.jsx';
import { MouseAim, TouchControls, useArenaControls } from './client/controls.jsx';
import { useNetworkArena } from './client/useNetworkArena.jsx';
import { FIGHTERS, DT } from './shared/fighters.mjs';
import { movePlayer } from './shared/movement.mjs';
import { SPAWNS } from './shared/map.mjs';
import './game.css';
export default function Karczmageddon() {
  const [character, setCharacter] = useState('fox'), [touch, setTouch] = useState(false), [mode, setMode] = useState('menu');
  const [nickname, setNickname] = useState(''), [code, setCode] = useState(() => new URLSearchParams(location.search).get('room') ?? '');
  const [copied, setCopied] = useState(false);
  const controls = useArenaControls();
  const network = useNetworkArena(controls);
  const player = useRef(null), practiceWorld = useRef(null);
  const [practiceFrame, setPracticeFrame] = useState(null);
  const createPlayer = () => ({ ...SPAWNS[0], character, hp: FIGHTERS[character].maxHp, maxHp: FIGHTERS[character].maxHp, alive: true, vx: 0, vz: 0, id: 'practice', team: 0, input: {}, attackSeq: 0 });
  if (!player.current) player.current = createPlayer();
  useEffect(() => { player.current = createPlayer(); practiceWorld.current = { players: [player.current], projectiles: [], zones: [], counter: 0 }; controls.reset(); setPracticeFrame(null); }, [character]);
  useEffect(() => {
    if (network.room || mode !== 'practice') return;
    const timer = setInterval(() => {
      const now = Date.now(); player.current.input = controls.read(); movePlayer(player.current, player.current.input, DT, now);
      stepCombat(practiceWorld.current, DT, now);
      setPracticeFrame({ ...practiceWorld.current, now, at: performance.now(), projectiles: practiceWorld.current.projectiles.map(p => ({ ...p })) });
    }, DT * 1000);
    return () => clearInterval(timer);
  }, [controls, mode, network.room]);
  const room = network.room;
  const ownRef = room ? network.entities.get(network.playerId) ?? player : player;
  const pick = <label>Character<select aria-label="Character" value={character} onChange={event => setCharacter(event.target.value)}>{Object.entries(FIGHTERS).map(([id, fighter]) => <option value={id} key={id}>{fighter.name} · {fighter.role}</option>)}</select></label>;
  const me = room?.players.find(p => p.id === network.playerId);
  const inMatch = room && room.phase !== 'lobby';
  const seconds = deadline => Math.max(0, Math.ceil((deadline - room.now) / 1000));
  const clock = deadline => { const time = seconds(deadline); return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`; };
  const winnerName = team => room.players.find(p => p.team === team)?.nickname ?? `Team ${team + 1}`;
  const resultTitle = room?.winner === null ? 'Match drawn' : room?.winner === me?.team ? 'Victory. Drinks on you!' : `${room ? winnerName(room.winner) : ''} wins`;

  return <main className="ka-game">
    <header className="ka-header">{room ? <button disabled={network.busy} onClick={() => network.request('room:leave')}>Leave room</button> : mode === 'practice' ? <button onClick={() => { setMode('menu'); controls.reset(); }}>Menu</button> : <Link to="/games/">All games</Link>}<h1>Karczmageddon</h1><button aria-pressed={touch} onClick={() => setTouch(value => !value)}>Touch controls</button></header>
    <div className="ka-world"><Canvas orthographic shadows={{ type: PCFShadowMap }} dpr={[1, 1.5]} camera={{ position: [0, 27, 19], near: 0.1, far: 100 }}><Arena /><MouseAim controls={controls} playerRef={ownRef} /><Suspense fallback={null}><WorldEffects snapshot={room ?? practiceFrame} receivedAt={room ? network.latest.current?.at ?? performance.now() : practiceFrame?.at ?? performance.now()} />{room ? room.players.map(p => <Combatant key={`${p.id}-${p.character}`} characterId={p.character} entityRef={network.entities.get(p.id)} team={p.team} local={p.id === network.playerId} />) : mode === 'practice' && <Combatant key={character} characterId={character} entityRef={player} local />}</Suspense></Canvas></div>
    {!room && mode === 'menu' && <section className="ka-dialog" aria-label="Play menu"><p className="ka-kicker">A VERY QUESTIONABLE DUEL</p><h2>Meet me at the tavern.</h2><p>Create a private 1v1 room or join a friend. Landscape works best on phones.</p><label>Nickname<input aria-label="Nickname" maxLength={18} placeholder="Guest" value={nickname} onChange={event => setNickname(event.target.value)} /></label>{pick}<button className="ka-primary" disabled={network.busy} onClick={() => network.request('room:create', { nickname, character })}>Create room</button><div className="ka-join"><input aria-label="Room code" placeholder="ROOM CODE" maxLength={6} value={code} onChange={event => setCode(event.target.value.toUpperCase())} /><button disabled={network.busy || code.length !== 6} onClick={() => network.request('room:join', { code, nickname, character })}>Join</button></div><button disabled={network.busy} onClick={() => { network.clearError(); setMode('practice'); }}>Practice solo</button>{network.error && <p className="ka-error" role="alert">{network.error}</p>}</section>}
    {room?.phase === 'lobby' && <section className="ka-dialog" aria-label="Room lobby"><p className="ka-kicker">PRIVATE 1V1</p><h2>Room {room.code}</h2><div className="ka-room-code"><input aria-label="Invite link" readOnly value={`${location.origin}/games/karczmageddon/?room=${room.code}`} onFocus={event => event.target.select()} /><button onClick={async () => { try { await navigator.clipboard.writeText(`${location.origin}/games/karczmageddon/?room=${room.code}`); setCopied(true); } catch { setCopied(false); } }}>{copied ? 'Copied' : 'Copy invite'}</button></div><ul className="ka-player-list">{room.players.map(p => <li key={p.id}><strong>{p.nickname}{p.id === network.playerId ? ' (you)' : ''}</strong><span>{FIGHTERS[p.character].name} · {!p.connected ? 'Reconnecting' : p.ready ? 'Ready' : 'Not ready'}</span></li>)}</ul>{room.players.length < 2 && <p>Waiting for a friend. Characters must be different.</p>}<label>Your character<select aria-label="Your character" value={me?.character ?? character} disabled={network.busy} onChange={event => network.request('room:select', { character: event.target.value })}>{Object.entries(FIGHTERS).map(([id, fighter]) => <option key={id} value={id} disabled={room.players.some(p => p.id !== network.playerId && p.character === id)}>{fighter.name}</option>)}</select></label><p>WASD / arrows to move, mouse to aim, hold click to attack. On phones, drag Move and Aim &amp; fire.</p><button className="ka-primary" disabled={network.busy} onClick={() => network.request('room:ready')}>{me?.ready ? 'Cancel ready' : 'Ready up'}</button>{network.error && <p className="ka-error" role="alert">{network.error}</p>}</section>}
    {inMatch && <div className="ka-match-label">Round {room.round} · {room.scores.join(' : ')}<span>{room.phase === 'playing' ? `${clock(room.roundEndsAt)} · First to 3` : 'First to 3 round wins'}</span></div>}
    {inMatch && room.phase !== 'results' && <div className="ka-health-hud">{room.players.map(p => <div key={p.id} className={p.id === network.playerId ? 'ka-own-health' : ''}><strong>{p.nickname}</strong><span>{Math.ceil(p.hp)} / {p.maxHp}{p.poisonUntil > room.now ? ' · Poisoned' : ''}{!p.alive ? ' · Knocked out' : ''}</span></div>)}</div>}
    {room?.phase === 'countdown' && <div className="ka-round-banner" role="status"><strong>Round {room.round}</strong><b>{seconds(room.phaseEndsAt)}</b><span>Get ready · full health, fresh arena</span></div>}
    {room?.phase === 'round-result' && <div className="ka-round-banner" role="status"><strong>{room.roundWinner === null ? 'Round drawn' : `${winnerName(room.roundWinner)} takes the round`}</strong><span>{room.reason === 'round-timeout' ? 'Time expired. No point awarded.' : room.reason === 'simultaneous' ? 'Double knockout. No point awarded.' : 'Eliminated. No respawns this round.'}</span><b>{seconds(room.phaseEndsAt)}</b><span>Next round starts shortly</span></div>}
    {room?.phase === 'results' && <section className="ka-dialog" aria-label="Match results"><p className="ka-kicker">TAVERN VERDICT</p><h2>{resultTitle}</h2><p className="ka-final-score">{room.scores.join(' : ')}</p><p>{room.reason === 'forfeit' ? 'Opponent left or did not reconnect in time.' : room.reason === 'match-timeout' ? 'Ten-minute match limit reached. Highest round score wins; equal scores draw.' : 'First to three round wins.'}</p><button className="ka-primary" disabled={network.busy || room.players.length !== 2 || room.players.some(p => !p.connected) || room.rematchVotes.includes(network.playerId)} onClick={() => network.request('room:rematch')}>{room.rematchVotes.includes(network.playerId) ? 'Waiting for opponent…' : `Rematch (${room.rematchVotes.length}/2)`}</button><button disabled={network.busy} onClick={() => network.request('room:return')}>Back to lobby</button>{network.error && <p className="ka-error" role="alert">{network.error}</p>}</section>}
    {room && network.status !== 'connected' && <div className="ka-reconnect" role="status">Reconnecting… Your spot is held for 15 seconds.</div>}
    {!room && mode === 'practice' && <div className="ka-practice">{pick}<span>WASD to move · mouse aim · hold click to attack</span></div>}
    {(mode === 'practice' || room?.phase === 'playing') && <TouchControls controls={controls} visible={touch} />}
  </main>;
}
