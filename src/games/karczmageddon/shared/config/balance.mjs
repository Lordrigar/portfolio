export const POISON = { radius: 1.35, lifetime: 2600, linger: 1100, dps: 8, slow: 0.15 };
export const ULTIMATE = {
  defaultCost: 1000,
  passivePerSecond: 10,
  rewards: { damageDealt: 1, healingDone: 1.5, damageBlocked: 0.5 },
};
export const TICK_RATE = 30;
export const DT = 1 / TICK_RATE;
