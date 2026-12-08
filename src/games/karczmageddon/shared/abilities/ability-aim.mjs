import { FIGHTERS } from '../index.ts';
import { primaryStats } from '../attacks/primary-aim.mjs';
export { abilityTarget, clippedReach } from '../physics/targeting.mjs';
export const attackPreview = (p, input) => primaryStats(p).preview(p, input);
export const abilityPreview = (p, input, slot) =>
  FIGHTERS[p.character].abilities[slot].preview(p, input);
