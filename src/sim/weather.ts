/** One spell of rain. Times are in seconds of race time. */
export interface Shower {
  readonly start: number
  readonly duration: number
  /** How wet the track can get, from 0 to 1. Below 1 is light rain. */
  readonly peak: number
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
  /** The rain that really falls, or null if none does. */
  readonly shower: Shower | null
  /** When rain is forecast to start, or null if none is. Without a shower, it's a false alarm. */
  readonly rainDue: number | null
  readonly startError: ForecastError
  readonly endError: ForecastError
}

/** Rain is due between 3 and 14 minutes into the race, and lasts 4 to 7 minutes. */
export const START_RANGE = [180, 840] as const
export const DURATION_RANGE = [240, 420] as const
export const LIGHT_PEAK_RANGE = [0.3, 0.7] as const
/** Shares of races. The rest are dry, with no rain forecast. */
export const HEAVY_SHARE = 0.5
export const LIGHT_SHARE = 0.2
export const FALSE_ALARM_SHARE = 0.15
/** Each side is drawn separately, so the middle of the range gives nothing away. */
const ERROR_RANGE = [0.1, 0.45] as const
/** Seconds before a change from which the forecast is exact, and rules out a false alarm. */
export const EXACT_FROM = 45

/** Makes the weather for a race. The same seed, a whole number, always gives the same. */
export function createWeather(seed: number): Weather {
  const random = randomFrom(seed)
  const between = ([min, max]: readonly [number, number]) => min + (max - min) * random()
  const error = () => ({ early: between(ERROR_RANGE), late: between(ERROR_RANGE) })
  const start = between(START_RANGE)
  const duration = between(DURATION_RANGE)
  const errors = { startError: error(), endError: error() }
  // Drawn last, so that nothing before it depends on the kind of race.
  const kind = random()
  const lightPeak = between(LIGHT_PEAK_RANGE)

  if (kind < HEAVY_SHARE) return { shower: { start, duration, peak: 1 }, rainDue: start, ...errors }
  if (kind < HEAVY_SHARE + LIGHT_SHARE) {
    return { shower: { start, duration, peak: lightPeak }, rainDue: start, ...errors }
  }
  const falseAlarm = kind < HEAVY_SHARE + LIGHT_SHARE + FALSE_ALARM_SHARE
  return { shower: null, rainDue: falseAlarm ? start : null, ...errors }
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
  return Math.max(0, Math.min(shower.peak, rained / WETTING_TIME) - drying / DRYING_TIME)
}

/** True once a false alarm is known to be one. */
export function isRuledOut(
  { shower, rainDue }: Pick<Weather, 'shower' | 'rainDue'>,
  raceTime: number,
): boolean {
  return shower === null && rainDue !== null && raceTime >= rainDue - EXACT_FROM
}

export type Forecast =
  | {
      /** None is due all race, a false alarm is over, or the track is drying or dry after rain. */
      readonly phase: 'no-rain' | 'missed' | 'drying' | 'dry'
    }
  | {
      /** The rain starts between `earliest` and `latest` seconds from now. At risk, it may not. */
      readonly phase: 'rain-risk' | 'rain-expected'
      readonly earliest: number
      readonly latest: number
    }
  | {
      /** The rain stops between `earliest` and `latest` seconds from now. */
      readonly phase: 'raining'
      readonly light: boolean
      readonly earliest: number
      readonly latest: number
    }

/** What the pit wall is told. If the rain comes, the real time is always within the range. */
export function forecastAt(weather: Weather, raceTime: number): Forecast {
  const { shower, rainDue, startError, endError } = weather
  if (rainDue === null) return { phase: 'no-rain' }
  if (isRuledOut(weather, raceTime)) return { phase: 'missed' }
  if (shower === null || raceTime < shower.start) {
    const toRain = rainDue - raceTime
    return {
      phase: toRain <= EXACT_FROM ? 'rain-expected' : 'rain-risk',
      ...estimate(toRain, startError),
    }
  }
  const end = shower.start + shower.duration
  if (raceTime < end) {
    return { phase: 'raining', light: shower.peak < 1, ...estimate(end - raceTime, endError) }
  }
  return { phase: wetnessAt(shower, raceTime) > 0 ? 'drying' : 'dry' }
}

function estimate(seconds: number, { early, late }: ForecastError) {
  const uncertain = Math.max(0, seconds - EXACT_FROM)
  return { earliest: seconds - early * uncertain, latest: seconds + late * uncertain }
}
