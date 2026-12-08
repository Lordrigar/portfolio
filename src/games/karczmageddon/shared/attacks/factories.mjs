// Convenience factories for the public attack behavior classes.
import { MeleeAttack, ProjectileAttack, TargetedThrowAttack } from './index.ts';
export { BaseAttack, MeleeAttack, ProjectileAttack, TargetedThrowAttack } from './index.ts';
export const meleeAttack = (options) => new MeleeAttack(options);
export const projectileAttack = (options) => new ProjectileAttack(options);
export const targetedThrowAttack = (options) => new TargetedThrowAttack(options);
