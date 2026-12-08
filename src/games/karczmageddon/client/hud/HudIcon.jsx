import { FIGHTERS } from '../../shared/index.ts';
export function HudIcon({ name, className = '' }) {
  return (
    <svg
      className={`ka-hud-icon ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'back' ? (
        <>
          <path d="m10 5-7 7 7 7M3 12h17" />
        </>
      ) : name === 'controls' ? (
        <>
          <rect x="3" y="7" width="18" height="13" rx="4" />
          <path d="M8 11v5m-2.5-2.5h5M9 7l1-4h4l1 4" />
          <circle cx="16" cy="12" r=".8" />
          <circle cx="18" cy="15" r=".8" />
        </>
      ) : (
        <>
          <path d="M4 6h16M4 12h16M4 18h16" />
          <circle cx="9" cy="6" r="2" fill="currentColor" />
          <circle cx="16" cy="12" r="2" fill="currentColor" />
          <circle cx="7" cy="18" r="2" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

const abilityIcons = {
  healingThrow: (
    <>
      <path d="m11 3 6 3-2 4 5 8a5 5 0 0 1-2 7l-4 2a5 5 0 0 1-7-3l-2-9 5-5zM10 6l6 3" />
      <path d="M13 15v7m-3.5-3.5h7" />
    </>
  ),
  shieldAura: (
    <>
      <path d="m16 3 11 5v8c0 6-7 11-11 13C12 27 5 22 5 16V8z" />
      <path d="m16 9 2 5 5 .5-4 3.5 1 5-4-2.5-4 2.5 1-5-4-3.5 5-.5z" />
    </>
  ),
  charge: (
    <>
      <path d="m3 10 5 5-5 5m5-5h10M18 5v22m-4-17v12m12-12v12m-4-17v22M14 16h12" />
    </>
  ),
  leapSlam: (
    <>
      <path d="M8 5h16M8 2v7m4-7v7m8-7v7m4-7v7M16 9v9m-4-4 4 4 4-4M7 23l-4 4m22-4 4 4M16 23v6M9 20h14" />
    </>
  ),
  returningWeapon: (
    <>
      <path d="m9 27 11-19m-4-2 9 5-3 6-9-5zM5 18a11 11 0 0 1 0-9m0 0 5 1M5 9l-2 5M27 21a11 11 0 0 1-5 7m0 0 1-5m-1 5 5 1" />
    </>
  ),
  empoweredAttacks: (
    <>
      <path d="m3 24 9-16 7 16m-4-9 5-9 9 18M9 14l3 2 2-1M4 28h24M16 4l-3 6h5l-3 6" />
    </>
  ),
  poisonTrail: (
    <>
      <path d="m9 10-2-6 6 3 3-5 3 5 6-3-2 6zM8 26a5 5 0 0 1-1-10 6 6 0 0 1 11-2 5 5 0 0 1 8 4 4 4 0 0 1-1 8M9 22h1m5-3h1m5 4h1" />
    </>
  ),
  coneStun: (
    <>
      <path d="M5 13h5l10-6v18l-10-6H5zM10 19l2 8H8l-2-8M24 10a10 10 0 0 1 0 12m3-15a15 15 0 0 1 0 18M8 9 6 4l5 2 3-4 3 4" />
    </>
  ),
};
export function AbilityIcon({ character, kind }) {
  return (
    <svg
      className="ka-ability-icon"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {abilityIcons[FIGHTERS[character].abilities[kind].icon]}
    </svg>
  );
}
