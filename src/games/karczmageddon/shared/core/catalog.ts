import { FIGHTERS } from '../fighters.mjs';
import type { BaseCharacter } from './Character.ts';
export function characterFor(id:string):BaseCharacter{
  const character=(FIGHTERS as Readonly<Record<string,BaseCharacter>>)[id];
  if(!character)throw new Error(`Unknown character: ${id}`);
  return character;
}
