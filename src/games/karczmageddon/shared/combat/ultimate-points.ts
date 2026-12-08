import { characterFor } from '../characters/catalog.ts';
import type { Player } from '../types/contracts.ts';
import type { UltimateRewardEvent } from '../types/ultimate.ts';
export function awardUltimatePoints(
  player: Player | undefined,
  event: UltimateRewardEvent | 'passive',
  amount: number,
  now: number,
): number {
  if (
    !player?.alive ||
    player.connected === false ||
    player.ultimateUntil > now ||
    !Number.isFinite(amount) ||
    amount <= 0
  )
    return 0;
  const config = characterFor(player.character).ultimate;
  const rate = event === 'passive' ? config.passivePerSecond : config.rewards[event];
  const before = Math.max(0, Math.min(config.cost, player.ultCharge ?? 0));
  player.ultCharge = Math.min(config.cost, before + amount * rate);
  return player.ultCharge - before;
}
