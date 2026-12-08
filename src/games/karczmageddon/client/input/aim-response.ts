export interface AimResponseOptions {
  maxTravel: number;
  deadZone: number;
  exponent: number;
}
/** Pixel-based aiming independent of the knob's short visual travel. No time-based smoothing. */
export class AimResponse {
  readonly options: Readonly<AimResponseOptions>;
  constructor(options: Partial<AimResponseOptions> = {}) {
    this.options = Object.freeze({ maxTravel: 60, deadZone: 8, exponent: 1.35, ...options });
    const { maxTravel, deadZone, exponent } = this.options;
    if (
      !Number.isFinite(maxTravel) ||
      !Number.isFinite(deadZone) ||
      !Number.isFinite(exponent) ||
      deadZone < 0 ||
      maxTravel <= deadZone ||
      exponent < 1
    )
      throw Error('Invalid aim response');
  }
  sample(dx: number, dz: number) {
    const distance = Math.hypot(dx, dz),
      { maxTravel, deadZone, exponent } = this.options;
    if (!Number.isFinite(distance) || distance <= deadZone) return { x: 0, z: 0, atEdge: false };
    const pull = Math.min(1, (distance - deadZone) / (maxTravel - deadZone)) ** exponent;
    return { x: (dx / distance) * pull, z: (dz / distance) * pull, atEdge: distance >= maxTravel };
  }
}
export const touchAimResponse = new AimResponse();
