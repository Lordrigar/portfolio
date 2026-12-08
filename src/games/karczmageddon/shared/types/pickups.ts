export interface PickupSpawn {
  id: string;
  type: string;
  x: number;
  z: number;
  /** Null/omitted means one collection per round. Positive milliseconds opt into respawn. */
  respawnMs?: number | null;
}
export interface PickupState extends PickupSpawn {
  available: boolean;
  respawnAt: number | null;
  label: string;
  hudLabel: string;
  color: string;
  description: string;
}
/** Serializable effect state. Instances/behavior remain in the server registry. */
export interface PickupEffectState {
  hudLabel: string;
  type: string;
  label: string;
  color: string;
  magnitude: number;
  instant: boolean;
  startedAt: number;
  expiresAt: number;
}
