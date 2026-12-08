import { BaseCharacter, type CharacterOptions } from './BaseCharacter.ts';
// Composition is the normal extension path. A character can subclass BaseCharacter
// to override a lifecycle hook without changing the engine or the wire format.
export class ConfiguredCharacter extends BaseCharacter {
  readonly id: string;
  constructor(options: CharacterOptions) {
    super(options);
    this.id = options.id;
  }
}
