import { FIGHTERS } from './registry.ts';
import type { BaseCharacter } from './BaseCharacter.ts';
export function characterFor(id: string): BaseCharacter {
  const character = (FIGHTERS as Readonly<Record<string, BaseCharacter>>)[id];
  if (!character) throw new Error(`Unknown character: ${id}`);
  return character;
}
