import { Canvas } from '@react-three/fiber';
import { PCFShadowMap } from 'three';
import { Link } from 'react-router-dom';
import Arena from './client/Arena.jsx';
import './game.css';
export default function Karczmageddon() {
  return <main className="ka-game">
    <header className="ka-header"><Link to="/games/">All games</Link><h1>Karczmageddon</h1><Link to="/games/karczmageddon/model-preview/">Models</Link></header>
    <div className="ka-world"><Canvas orthographic shadows={{ type: PCFShadowMap }} dpr={[1, 1.5]} camera={{ position: [0, 27, 19], near: 0.1, far: 100 }}><Arena /></Canvas></div>
    <div className="ka-banner"><strong>The courtyard</strong><span>Three lanes. Two rivals. One questionable tavern.</span></div>
  </main>;
}
