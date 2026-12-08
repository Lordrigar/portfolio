import { FIGHTERS } from './fighters.mjs';
import { primaryStats } from './primary-aim.mjs';
export { abilityTarget,clippedReach } from './targeting.mjs';
export const attackPreview=(p,input)=>primaryStats(p).preview(p,input);
export const abilityPreview=(p,input,slot)=>FIGHTERS[p.character].abilities[slot].preview(p,input);
