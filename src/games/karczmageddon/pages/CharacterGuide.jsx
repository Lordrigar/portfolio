import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SynthwaveScene } from '../../../SynthwaveLanding.jsx';
import { GameNav, GameFooter, portraitUrl } from './NeonPage.jsx';
import { useGameCatalog, CatalogStatus } from '../client/network/useGameCatalog.jsx';
const points = (amount) => `${amount} point${amount === 1 ? '' : 's'}`;
const seconds = (ms) => `${Number((ms / 1000).toFixed(2))}s`;
import '../styles/character-guide.css';
function Numbers({ values, label }) {
  return (
    <ul className="ka-guide-values" aria-label={label}>
      {values.map((value) => (
        <li key={value}>{value}</li>
      ))}
    </ul>
  );
}
export default function CharacterGuide() {
  const { hash } = useLocation();
  const { catalog, error, retry } = useGameCatalog();
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash, catalog]);
  if (!catalog)
    return (
      <main className="neon-page">
        <SynthwaveScene />
        <GameNav current="characters" />
        <div className="neon-content">
          <CatalogStatus error={error} retry={retry} />
        </div>
      </main>
    );
  const ULTIMATE = catalog.balance.ultimate;
  return (
    <main className="ka-guide neon-page">
      <SynthwaveScene />
      <GameNav current="characters" />
      <div className="neon-content">
        <section className="ka-guide-intro">
          <p className="neon-eyebrow">Karczmageddon / Character field guide</p>
          <h1 className="neon-title">Know your troublemakers.</h1>
          <p>
            {catalog.characters.length} characters. A basic attack, one skill and one ultimate each.
            These are the current playtest kits; balance may change. Damage values are before
            shields and damage reduction; all distances use arena units.
          </p>
          <nav aria-label="Characters">
            {catalog.characters.map((f) => {
              const { id } = f;
              return (
                <a href={`#${id}`} key={id}>
                  {f.name}
                </a>
              );
            })}
          </nav>
        </section>
        <div className="ka-guide-roster">
          {catalog.characters.map((f) => {
            const { id } = f,
              info = f.copy,
              kit = f.kit,
              numbers = f.stats;
            return (
              <article
                id={id}
                key={id}
                style={{
                  '--fighter-color': {
                    fox: '#f497c8',
                    krecik: '#a5a2ed',
                    janosik: '#87dbe9',
                    'gypsy-king': '#edb6ff',
                  }[id],
                }}
              >
                <div className="ka-guide-profile">
                  <div className="ka-guide-portrait">
                    <img
                      src={portraitUrl(id)}
                      alt={`${f.name} with their signature weapon`}
                      width="512"
                      height="512"
                      loading="lazy"
                    />
                  </div>
                  <div className="ka-guide-identity">
                    <div>
                      <p>{f.role}</p>
                      <h2>{f.name}</h2>
                    </div>
                    <p>{info.intro}</p>
                  </div>
                </div>
                <div className="ka-guide-base-stats">
                  <span>
                    <b>{f.maxHp} HP</b> Max health
                  </span>
                  <span>
                    <b>{f.speed} units/s</b> Move speed
                  </span>
                </div>
                <dl>
                  <dt>
                    <b>ATTACK</b> Basic attack
                  </dt>
                  <dd>
                    <p>{info.basic}</p>
                    <Numbers values={numbers.attack} label={`${f.name} basic attack stats`} />
                  </dd>
                  <dt>
                    <b>E</b> {kit.skill} <small>{seconds(kit.cooldown)} cooldown</small>
                  </dt>
                  <dd>
                    <p>{info.skill}</p>
                    <Numbers values={numbers.skill} label={`${kit.skill} stats`} />
                  </dd>
                  <dt>
                    <b>Q</b> {kit.ultimate} <small>{f.ultimate.cost} points</small>
                  </dt>
                  <dd>
                    <p>{info.ultimate}</p>
                    <Numbers
                      values={[
                        ...numbers.ultimate,
                        `${f.ultimate.passivePerSecond} points/s passive`,
                        `${points(f.ultimate.rewards.damageDealt)} / damage dealt`,
                        `${points(f.ultimate.rewards.healingDone)} / HP healed`,
                        `${points(f.ultimate.rewards.damageBlocked)} / damage blocked`,
                      ]}
                      label={`${kit.ultimate} stats`}
                    />
                  </dd>
                </dl>
                <aside>{info.tip}</aside>
              </article>
            );
          })}
        </div>
        <section className="ka-guide-rules">
          <h2>A few rules of the tavern.</h2>
          <p>
            <strong>Desktop:</strong> WASD or arrows move, mouse aims. Hold left click to preview an
            attack and release to fire once; holding does not repeat fire. Hold E/Q to preview reach
            and the affected area, release to cast; Escape cancels. Charge shows its lane and
            stopping stomp; self abilities show their footprint.
          </p>
          <p>
            <strong>Touch:</strong> left stick moves. Hold and drag the right stick to aim; release
            to attack once. Holding it, including at the edge, never fires. Return it to the center
            before releasing to cancel. Drag an ability button to target and release to cast. Drag
            far away to cancel.
          </p>
          <p>
            <strong>Ultimates:</strong> each character has a point cost and reward rates listed
            above. Default rewards are {ULTIMATE.rewards.damageDealt} point per enemy HP damaged,{' '}
            {ULTIMATE.rewards.healingDone} per HP actually healed, and{' '}
            {ULTIMATE.rewards.damageBlocked} per damage prevented by your shields or reduction.
            Overhealing and overkill do not count. Rewards pause during your own ultimate; ultimate
            damage grants no offensive points. Passive points accrue only while alive in combat.
            Unused points carry between rounds, reset each match, and are spent on cast. Practice
            offers a refill button.
          </p>
          <p>
            <strong>Bushes:</strong> conceal you from distant enemies. A living enemy within a short
            distance in the same bush can spot you, with clear line of sight. Attacking or using an
            ability exposes a small surrounding area, including a teammate hiding beside you. Taking
            enemy damage reveals the struck character for 1.5 seconds; further hits, including
            poison ticks, refresh it.
          </p>
          <p>
            <strong>Current matches:</strong> public or private{' '}
            {catalog.modes.map((m) => m.id).join(' / ')} matches,{' '}
            {catalog.settings.defaults.roundMinutes}-minute rounds and first to{' '}
            {catalog.settings.defaults.wins} wins by default, no respawns within a round. The host
            can choose from this server’s enabled room settings when creating a room or in the
            lobby. Everyone readies up, then the host starts. In 2v2, eliminate the entire enemy
            team to win a round.
          </p>
        </section>
      </div>
      <GameFooter />
    </main>
  );
}
