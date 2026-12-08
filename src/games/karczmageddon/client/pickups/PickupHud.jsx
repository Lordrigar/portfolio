import { PickupIcon } from './PickupIcons.jsx';
export default function PickupHud({ pickups, player, now }) {
  const effects = (player?.pickupEffects ?? []).filter((e) => e.expiresAt > now);
  return (
    <section className="ka-pickup-hud" aria-label="Map pickups">
      <div className="ka-pickup-availability">
        {(pickups ?? []).map((p) => (
          <div
            key={p.id}
            className="ka-pickup-pill"
            data-available={p.available}
            style={{ '--pickup-color': p.color }}
            title={`${p.label}: ${p.description}. ${p.available ? 'Available near center' : p.respawnAt ? 'Respawning' : 'Collected for this round'}`}
            aria-label={`${p.label}: ${p.available ? p.description : p.respawnAt ? `respawns in ${Math.max(0, Math.ceil((p.respawnAt - now) / 1000))} seconds` : 'collected, no respawn this round'}`}
          >
            <PickupIcon type={p.type} />
            <span>
              {p.available
                ? p.hudLabel
                : p.respawnAt
                  ? `${Math.max(0, Math.ceil((p.respawnAt - now) / 1000))}s`
                  : 'Collected'}
            </span>
          </div>
        ))}
      </div>
      {effects.map((effect) => (
        <div
          key={effect.type}
          className="ka-pickup-active"
          style={{ '--pickup-color': effect.color }}
          role="status"
          aria-label={
            effect.instant
              ? `${Math.ceil(effect.magnitude)} HP restored instantly`
              : `${effect.label}: ${Math.ceil((effect.expiresAt - now) / 1000)} seconds remaining`
          }
        >
          <PickupIcon type={effect.type} />
          <span>{effect.hudLabel}</span>
          {!effect.instant && (
            <>
              <strong>{Math.ceil((effect.expiresAt - now) / 1000)}s</strong>
              <span
                className="ka-pickup-timer"
                style={{
                  width: `${Math.max(0, Math.min(1, (effect.expiresAt - now) / (effect.expiresAt - effect.startedAt))) * 100}%`,
                }}
              />
            </>
          )}
        </div>
      ))}
    </section>
  );
}
