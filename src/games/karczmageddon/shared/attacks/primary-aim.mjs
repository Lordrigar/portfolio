import { FIGHTERS } from '../index.ts';
export const primaryStats = (p) => FIGHTERS[p.character].attack.resolve(p);
export const primaryAim = (p, input, attack = primaryStats(p)) => attack.aim(p, input);
