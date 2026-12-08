import { Link } from 'react-router-dom';
import { SynthwaveScene } from '../../../SynthwaveLanding.jsx';
import { useGameCatalog, CatalogStatus } from '../client/network/useGameCatalog.jsx';
import { GameNav, GameFooter, portraitUrl } from './NeonPage.jsx';
import '../styles/about-game.css';
export default function AboutGame() {
  const { catalog, error, retry } = useGameCatalog();
  if (!catalog)
    return (
      <main className="neon-page">
        <SynthwaveScene />
        <GameNav current="about" />
        <div className="neon-content">
          <CatalogStatus error={error} retry={retry} />
        </div>
      </main>
    );
  return (
    <main className="neon-page ka-about">
      <SynthwaveScene />
      <GameNav current="about" />
      <div className="neon-content">
        <section className="ka-about-hero">
          <div>
            <p className="neon-eyebrow">A very questionable battle arena</p>
            <h1 className="neon-title">{catalog.game.name}</h1>
            <h2>
              One tavern.
              <br />
              No quiet nights.
            </h2>
            <p>
              {catalog.characters.length} unlikely legends, one very bad idea. Pick your character,
              gather your friends and settle it in a fast, top-down arena brawl.
            </p>
            <div className="neon-actions">
              <Link className="neon-button" to="/games/karczmageddon/">
                Play with friends
              </Link>
              <Link className="neon-link" to="/games/karczmageddon/characters/">
                Meet the characters
              </Link>
            </div>
          </div>
          <div className="ka-about-lineup" aria-label="Available playable characters">
            {catalog.characters.map((f) => (
              <img key={f.id} src={f.portrait} alt={f.name} width="512" height="512" />
            ))}
          </div>
        </section>
        <dl className="ka-about-facts neon-panel">
          <div>
            <dt>Pick your fight</dt>
            <dd>{catalog.modes.map((m) => m.id).join(' / ')}</dd>
          </div>
          <div>
            <dt>Take the match</dt>
            <dd>First to {catalog.settings.defaults.wins} by default</dd>
          </div>
          <div>
            <dt>Make it count</dt>
            <dd>No round respawns</dd>
          </div>
          <div>
            <dt>Bring your friends</dt>
            <dd>Public & private rooms</dd>
          </div>
        </dl>
        <section className="ka-about-roster">
          <div className="ka-about-section-heading">
            <p className="neon-eyebrow">Find your role</p>
            <h2>Choose your kind of trouble.</h2>
          </div>
          <div>
            {catalog.characters.map((f) => (
              <Link
                key={f.id}
                className="neon-panel"
                to={`/games/karczmageddon/characters/#${f.id}`}
              >
                <img src={f.portrait} alt="" width="512" height="512" loading="lazy" />
                <span className="neon-eyebrow">{f.role}</span>
                <h3>{f.name}</h3>
                <p>{f.copy.intro}</p>
                <span className="ka-about-read">Explore skills</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="ka-about-rules">
          <div className="ka-about-section-heading">
            <p className="neon-eyebrow">The house rules</p>
            <h2>Small teams. Big consequences.</h2>
          </div>
          <div>
            <article className="neon-panel">
              <span aria-hidden="true">◇</span>
              <h3>Pick a side.</h3>
              <p>
                Create a public room or invite your friends privately. Choose teams and different
                characters, ready up, then let the host start.
              </p>
            </article>
            <article className="neon-panel">
              <span aria-hidden="true">✦</span>
              <h3>Make every round count.</h3>
              <p>
                Eliminate the other team before the {catalog.settings.defaults.roundMinutes}-minute
                round ends. No respawns until the next round. First to{' '}
                {catalog.settings.defaults.wins} round wins takes the match by default. Hosts choose
                from this server’s enabled round lengths and win targets.
              </p>
            </article>
            <article className="neon-panel">
              <span aria-hidden="true">⌁</span>
              <h3>Keep them guessing.</h3>
              <p>
                Bushes hide you at a distance. Nearby enemies can spot you. Attacks expose the area
                around you; taking damage briefly gives you away.
              </p>
            </article>
          </div>
        </section>
        <section className="ka-about-start neon-panel">
          <div>
            <p className="neon-eyebrow">No download. Just trouble.</p>
            <h2>Meet me at the tavern.</h2>
            <p>Keyboard and mouse on desktop. Movement and aim sticks on mobile.</p>
          </div>
          <Link className="neon-button" to="/games/karczmageddon/">
            Enter the arena
          </Link>
        </section>
      </div>
      <GameFooter />
    </main>
  );
}
