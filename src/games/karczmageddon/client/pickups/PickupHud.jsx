import { PickupIcon } from './PickupIcons.jsx';
export default function PickupHud({ player, now }) {
  const effects = (player?.pickupEffects ?? []).filter((e) => e.expiresAt > now);
  if (!effects.length) return null;
  return (
    <section className="ka-pickup-hud" aria-label="Pickup effects">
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
