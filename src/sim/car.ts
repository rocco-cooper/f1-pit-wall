import { sampleAt, type Track } from './track'

/** Performance limits in SI units, at a grip of 1 and with no fuel on board. */
export interface CarSpec {
  /** m/s */
  readonly topSpeed: number
  /** Acceleration from standstill, m/s². Fades to zero at top speed. */
  readonly acceleration: number
  /** m/s² */
  readonly braking: number
  /** Sideways grip in corners, m/s² */
  readonly cornering: number
  /** Car and driver without fuel, kg */
  readonly dryMass: number
  /** kg */
  readonly fuelPerKm: number
}

export const DEFAULT_CAR: CarSpec = {
  topSpeed: 93,
  acceleration: 15,
  braking: 38,
  cornering: 32,
  dryMass: 800,
  fuelPerKm: 0.35,
}

/**
 * The fastest speed at each track sample that still makes every corner ahead,
 * at a grip of 1 and ignoring top speed. Use `speedLimitAt` to read it.
 */
export function computeCornerLimits(track: Track, car: CarSpec): number[] {
  const limits = track.curvature.map((k) => (k > 0 ? Math.sqrt(car.cornering / k) : Infinity))
  // Walk backwards so braking starts early enough. Two laps, because a corner
  // just after the start line affects the end of the previous lap.
  const n = limits.length
  for (let i = 2 * n - 1; i >= 0; i--) {
    const next = limits[(i + 1) % n]
    const brakingLimit = Math.sqrt(next * next + 2 * car.braking * track.spacing)
    limits[i % n] = Math.min(limits[i % n], brakingLimit)
  }
  return limits
}

/**
 * Speed limit at a distance for the current grip.
 *
 * Grip multiplies both cornering and braking, so it multiplies every squared
 * speed in `computeCornerLimits`. Scaling by its square root therefore equals
 * recomputing the whole track, and is cheap enough to do every step.
 */
export function speedLimitAt(
  track: Track,
  car: CarSpec,
  cornerLimits: readonly number[],
  grip: number,
  distance: number,
): number {
  return Math.min(car.topSpeed, Math.sqrt(grip) * sampleAt(track, cornerLimits, distance))
}

/** Speed after `dt` seconds of full throttle, held to `limit`. Fuel weight slows it down. */
export function nextSpeed(
  speed: number,
  limit: number,
  fuel: number,
  car: CarSpec,
  dt: number,
): number {
  const weightFactor = car.dryMass / (car.dryMass + fuel)
  const drive = car.acceleration * weightFactor * (1 - (speed / car.topSpeed) ** 2)
  return Math.min(speed + drive * dt, limit)
}

/** Fuel left in kg after covering `metres`. Stops at 0. */
export function burnFuel(fuel: number, car: CarSpec, metres: number): number {
  return Math.max(0, fuel - (car.fuelPerKm * metres) / 1000)
}
