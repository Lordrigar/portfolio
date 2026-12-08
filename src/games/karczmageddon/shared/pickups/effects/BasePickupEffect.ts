import type { Player } from '../../types/contracts.ts';
export abstract class BasePickupEffect {
  abstract readonly type: string;
  canApply(player: Player): boolean {
    return player.alive && player.connected !== false && !player.leap;
  }
  abstract apply(player: Player, now: number): void;
  damageMultiplier(_player: Player, _now: number): number {
    return 1;
  }
}
