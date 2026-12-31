/** One spell of rain. Times are in seconds of race time. */
export interface Shower {
  readonly start: number
  readonly duration: number
}

/**
 * How far off a forecast is, as shares of the time left. Being shares, they shrink
 * the range steadily, and what a forecast has ruled out never becomes possible again.
 */
export interface ForecastError {
  /** How much too early the earliest time is. */
  readonly early: number
  /** How much too late the latest time is. */
  readonly late: number
}

/** The rain in one race, and how well it is forecast. */
export interface Weather {
  readonly shower: Shower
  readonly startError: ForecastError
  readonly endError: ForecastError
}

/** Rain starts between 3 and 14 minutes into the race, and lasts 4 to 7 minutes. */
export const START_RANGE = [180, 840] as const
export const DURATION_RANGE = [240, 420] as const
/** Each side is drawn separately, so the middle of the range gives nothing away. */
const ERROR_RANGE = [0.1, 0.45] as const
/** Seconds before a change from which the forecast is exact. */
export const EXACT_FROM = 30

/** Makes the weather for a race. The same seed, a whole number, always gives the same. */
export function createWeather(seed: number): Weather {
  const random = randomFrom(seed)
  const between = ([min, max]: readonly [number, number]) => min + (max - min) * random()
  const error = () => ({ early: between(ERROR_RANGE), late: between(ERROR_RANGE) })
  return {
    shower: { start: between(START_RANGE), duration: between(DURATION_RANGE) },
    startError: error(),
    endError: error(),
  }
}

/** Mulberry32, a small generator of evenly spread numbers from 0 to 1. */
function randomFrom(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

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
  /** The rain starts or stops between `earliest` and `latest` seconds from now. */
  | {
      readonly phase: 'rain-expected' | 'raining'
      readonly earliest: number
      readonly latest: number
    }

/** What the pit wall is told. The real time is always within the range given. */
export function forecastAt({ shower, startError, endError }: Weather, raceTime: number): Forecast {
  const end = shower.start + shower.duration
  if (raceTime < shower.start) {
    return { phase: 'rain-expected', ...estimate(shower.start - raceTime, startError) }
  }
  if (raceTime < end) return { phase: 'raining', ...estimate(end - raceTime, endError) }
  return { phase: wetnessAt(shower, raceTime) > 0 ? 'drying' : 'dry' }
}

function estimate(seconds: number, { early, late }: ForecastError) {
  const uncertain = Math.max(0, seconds - EXACT_FROM)
  return { earliest: seconds - early * uncertain, latest: seconds + late * uncertain }
}
