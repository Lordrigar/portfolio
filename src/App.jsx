import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import SynthwaveLanding, { SynthwaveScene } from './SynthwaveLanding.jsx';

const FoxAdventure = lazy(() => import('./games/fox-adventure/FoxAdventure.jsx'));
const Karczmageddon = lazy(() => import('./games/karczmageddon/Karczmageddon.jsx'));
const CharacterGuide = lazy(() => import('./games/karczmageddon/CharacterGuide.jsx'));
const ModelPreview = lazy(() => import('./games/karczmageddon/ModelPreview.jsx'));

function PageTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = pathname.startsWith('/games/karczmageddon/characters') ? 'Characters & Skills | Karczmageddon' : pathname.startsWith('/games/karczmageddon/model-preview')
      ? 'Model Preview | Karczmageddon'
      : pathname.startsWith('/games/karczmageddon') ? 'Karczmageddon | Portfolio'
      : pathname.startsWith('/games/fox-adventure')
      ? "Fox’s Adventure | Portfolio"
      : pathname.startsWith('/games') ? 'Games | Portfolio' : 'Portfolio | Welcome to my humble collection';
  }, [pathname]);
  return null;
}


function GameLoading() {
  return <main className="synth-landing synth-loading">
    <SynthwaveScene />
    <header className="synth-nav">
      <Link className="synth-wordmark" to="/games/">GAMES</Link>
      <span className="synth-current">Portfolio</span>
    </header>
    <div className="synth-loading-content">
      <section className="synth-loading-card" role="status" aria-live="polite">
        <div className="synth-loading-bars" aria-hidden="true"><span /><span /><span /><span /><span /></div>
        <h1>Loading game…</h1>
      </section>
    </div>
  </main>;
}

function Games() {
  return <main className="synth-landing synth-games">
    <SynthwaveScene />
    <header className="synth-nav">
      <Link className="synth-wordmark" to="/"><span aria-hidden="true">←</span> PORTFOLIO</Link>
      <span className="synth-current" aria-current="page">Games</span>
    </header>
    <div className="synth-library">
      <h1 className="synth-sr-only">Games</h1>
      <Link className="synth-game-card" to="/games/fox-adventure/">
        <div className="synth-game-art">
          <div className="synth-fox-glow" aria-hidden="true" />
          <img src="/games/fox-adventure/sprites/idle-00.png" alt="Sleepy pixel fox wearing a yellow hat" />
        </div>
        <div className="synth-game-copy">
          <h2>Fox&rsquo;s Adventure</h2>
          <p>A tired project manager on a quest to make it home from work.</p>
          <span className="synth-game-play">Play <span aria-hidden="true">→</span></span>
        </div>
      </Link>
      <Link className="synth-game-card" to="/games/karczmageddon/">
        <div className="synth-game-copy">
          <h2>Karczmageddon</h2>
          <p>Four questionable heroes. One tavern arena. Challenge a friend to a 1v1 duel.</p>
          <span className="synth-game-play">Playtest <span aria-hidden="true">→</span></span>
        </div>
      </Link>
    </div>
    <footer className="synth-footer"><span aria-hidden="true">✦</span> Made for the fun of it.</footer>
  </main>;
}

export default function App() {
  return <BrowserRouter><PageTitle /><Suspense fallback={<GameLoading />}>
    <Routes>
      <Route path="/" element={<SynthwaveLanding />} />
      <Route path="/games/" element={<Games />} />
      <Route path="/games/fox-adventure/" element={<FoxAdventure />} />
      <Route path="/games/karczmageddon/" element={<Karczmageddon />} />
      <Route path="/games/karczmageddon/characters/" element={<CharacterGuide />} />
      <Route path="/games/karczmageddon/model-preview/" element={<ModelPreview />} />
      <Route path="*" element={<main><h1>Page not found</h1><Link to="/">Back to portfolio</Link></main>} />
    </Routes>
  </Suspense></BrowserRouter>;
}
