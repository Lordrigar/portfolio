import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PCFShadowMap } from 'three';
import { Link } from 'react-router-dom';
import Arena from './client/Arena.jsx';
import Combatant from './client/Combatant.jsx';
import { MouseAim, TouchControls, useArenaControls } from './client/controls.jsx';
import { FIGHTERS, DT } from './shared/fighters.mjs';
import { movePlayer } from './shared/movement.mjs';
import { SPAWNS } from './shared/map.mjs';
import './game.css';
export default function Karczmageddon() {
  const [character, setCharacter] = useState('fox');
  const [touch, setTouch] = useState(false);
  const controls = useArenaControls();
  const player = useRef(null);
  const createPlayer = () => ({ ...SPAWNS[0], character, hp: FIGHTERS[character].maxHp, maxHp: FIGHTERS[character].maxHp, alive: true, vx: 0, vz: 0 });
  if (!player.current) player.current = createPlayer();
  useEffect(() => { player.current = createPlayer(); controls.reset(); }, [character]);
  useEffect(() => { const timer = setInterval(() => movePlayer(player.current, controls.read(), DT), DT * 1000); return () => clearInterval(timer); }, [controls]);
  return <main className="ka-game">
    <header className="ka-header"><Link to="/games/">All games</Link><h1>Karczmageddon</h1><button aria-pressed={touch} onClick={() => setTouch(value => !value)}>Touch controls</button></header>
    <div className="ka-world"><Canvas orthographic shadows={{ type: PCFShadowMap }} dpr={[1, 1.5]} camera={{ position: [0, 27, 19], near: 0.1, far: 100 }}><Arena /><MouseAim controls={controls} playerRef={player} /><Suspense fallback={null}><Combatant key={character} characterId={character} entityRef={player} local /></Suspense></Canvas></div>
    <div className="ka-practice"><label>Practice as <select aria-label="Practice character" value={character} onChange={event => { setCharacter(event.target.value); event.target.blur(); }}>{Object.entries(FIGHTERS).map(([id, fighter]) => <option value={id} key={id}>{fighter.name}</option>)}</select></label><span>WASD to move · mouse to aim</span></div>
    <TouchControls controls={controls} visible={touch} />
  </main>;
}
