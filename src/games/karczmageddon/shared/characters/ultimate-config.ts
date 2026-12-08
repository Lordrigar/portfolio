import { ULTIMATE } from '../config/balance.mjs';
import type { UltimateEconomy, UltimateEconomyOptions } from '../types/ultimate.ts';
export function ultimateEconomy(options: UltimateEconomyOptions = {}): Readonly<UltimateEconomy> {
  const config = {
    cost: options.cost ?? ULTIMATE.defaultCost,
    passivePerSecond: options.passivePerSecond ?? ULTIMATE.passivePerSecond,
    rewards: { ...ULTIMATE.rewards, ...options.rewards },
  };
  if (
    !Number.isFinite(config.cost) ||
    config.cost <= 0 ||
    [config.passivePerSecond, ...Object.values(config.rewards)].some(
      (n) => !Number.isFinite(n) || n < 0,
    )
  )
    throw Error('Invalid ultimate point economy');
  return Object.freeze({ ...config, rewards: Object.freeze(config.rewards) });
}
export function ultimateCost(player: { ultCost?: number }): number {
  return typeof player.ultCost === 'number' && Number.isFinite(player.ultCost) && player.ultCost > 0
    ? player.ultCost
    : ULTIMATE.defaultCost;
}
