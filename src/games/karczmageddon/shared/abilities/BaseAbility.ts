import { ultimateCost } from '../characters/ultimate-config.ts';
import type {
  AbilityBehavior,
  AbilitySnapshot,
  AbilityContext,
  AbilitySlot,
  Input,
  Player,
  Preview,
} from '../types/contracts.ts';
import { animate } from './effects.ts';
export interface AbilityParameters {
  cooldown?: number;
  range?: number;
}
export interface AbilityPresentation {
  animations?: Readonly<Record<string, string>>;
  icon?: string;
  projectileKind?: string;
}
export abstract class BaseAbility<P extends object> implements AbilityBehavior {
  abstract readonly type: string;
  constructor(
    public readonly params: Readonly<P & AbilityParameters>,
    public readonly presentation: Readonly<AbilityPresentation> = {},
  ) {}
  get icon(): string {
    return this.presentation.icon ?? this.type;
  }
  protected animation(name: string): string {
    return this.presentation.animations?.[name] ?? name;
  }
  protected animate(actor: Player, name: string, now: number) {
    animate(actor, this.animation(name), now);
  }
  ready(p: Player, now: number, slot: AbilitySlot): boolean {
    if (
      !p.alive ||
      p.connected === false ||
      p.stunUntil > now ||
      p.leap ||
      p.lecture ||
      p.actionLockUntil > now
    )
      return false;
    return slot === 'skill'
      ? !p.axeAway && !(p.skillReadyAt > now)
      : (p.ultCharge ?? 0) >= ultimateCost(p) && !p.charge && !(p.ultimateUntil > now);
  }
  canCast(_context: AbilityContext): boolean {
    return true;
  }
  abstract cast(context: AbilityContext): void;
  abstract preview(actor: Player, input: Input): Preview;
  update(_context: AbilityContext): void {}
  updateProjectiles(_context: AbilityContext): void {}
  expire(_context: AbilityContext): void {}
  interrupt(_context: AbilityContext): void {}
  reset(_actor: Player): void {}
  snapshot(_actor: Player): AbilitySnapshot {
    return {};
  }
  damageMultiplier(_actor: Player): number {
    return 1;
  }
  status(p: Player, now: number, slot: AbilitySlot, aiming = false): string {
    if (aiming) return 'Aim · release to cast';
    if (slot === 'skill') {
      const seconds = Math.max(0, Math.ceil(((p.skillReadyAt ?? 0) - now) / 1000));
      return seconds ? `${seconds}s` : 'Ready · hold to aim';
    }
    if (p.ultimateUntil > now)
      return `${this.activeLabel(p)} · ${Math.ceil((p.ultimateUntil - now) / 1000)}s`;
    return (p.ultCharge ?? 0) >= ultimateCost(p)
      ? 'Ready · hold to aim'
      : `${Math.floor(p.ultCharge ?? 0)} / ${ultimateCost(p)} points`;
  }
  protected activeLabel(_p: Player): string {
    return 'Active';
  }
  counter(p: Player, now: number, slot: AbilitySlot): string | number {
    if (slot === 'skill') return Math.max(0, Math.ceil(((p.skillReadyAt ?? 0) - now) / 1000)) || '';
    return p.ultimateUntil > now
      ? Math.ceil((p.ultimateUntil - now) / 1000)
      : (p.ultCharge ?? 0) < ultimateCost(p)
        ? `${Math.floor(p.ultCharge ?? 0)} / ${ultimateCost(p)} points`
        : '';
  }
  progress(p: Player, now: number, slot: AbilitySlot): number {
    return slot === 'ult'
      ? (p.ultCharge ?? 0) / ultimateCost(p)
      : this.cooldown > 0
        ? 1 - Math.max(0, (p.skillReadyAt ?? 0) - now) / this.cooldown
        : 1;
  }
  get range(): number {
    return this.params.range ?? 0;
  }
  get cooldown(): number {
    return this.params.cooldown ?? 0;
  }
  onDeath(context: AbilityContext): void {
    this.interrupt(context);
  }
  get canStop(): boolean {
    return false;
  }
  stop(_context: AbilityContext): void {}
}
