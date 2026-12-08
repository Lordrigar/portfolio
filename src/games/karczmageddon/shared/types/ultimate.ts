export type UltimateRewardEvent = 'damageDealt' | 'healingDone' | 'damageBlocked';
export interface UltimateEconomy {
  cost: number;
  passivePerSecond: number;
  rewards: Record<UltimateRewardEvent, number>;
}
export interface UltimateEconomyOptions {
  cost?: number;
  passivePerSecond?: number;
  rewards?: Partial<UltimateEconomy['rewards']>;
}
