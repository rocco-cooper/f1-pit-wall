/** One spell of rain. Times are in seconds of race time. */
export interface Shower {
  readonly start: number
  readonly duration: number
}

/** Rain starts around lap 5 and lasts about five laps. */
export const DEFAULT_SHOWER: Shower = { start: 300, duration: 360 }

/** Seconds of rain to go from dry to fully wet. */
export const WETTING_TIME = 90
/** Seconds without rain to go from fully wet to dry. */
export const DRYING_TIME = 240

/** How wet the track is, from 0 (dry) to 1 (fully wet). */
export function wetnessAt(shower: Shower | null, raceTime: number): number {
  if (shower === null || raceTime <= shower.start) return 0
  const rained = Math.min(raceTime - shower.start, shower.duration)
  const drying = Math.max(0, raceTime - shower.start - shower.duration)
  return Math.max(0, Math.min(1, rained / WETTING_TIME) - drying / DRYING_TIME)
}

export type Forecast =
  | { readonly phase: 'dry' | 'drying' }
  /** `seconds` until the rain starts or stops. */
  | { readonly phase: 'rain-expected' | 'raining'; readonly seconds: number }

export function forecastAt(shower: Shower | null, raceTime: number): Forecast {
  if (shower === null) return { phase: 'dry' }
  const end = shower.start + shower.duration
  if (raceTime < shower.start) return { phase: 'rain-expected', seconds: shower.start - raceTime }
  if (raceTime < end) return { phase: 'raining', seconds: end - raceTime }
  return { phase: wetnessAt(shower, raceTime) > 0 ? 'drying' : 'dry' }
}
