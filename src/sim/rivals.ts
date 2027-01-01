import type { Stint } from './result'
import { createSimulation, type LapRecord, type SimConfig, type SimState } from './simulation'
import type { TireCompound } from './tires'
import { isRuledOut, wetnessAt, WETTING_TIME } from './weather'

/** What a strategy knows about the race. */
export interface RaceConditions extends Pick<SimConfig, 'track' | 'shower' | 'raceLaps'> {
  /** When rain is forecast to start, or null if none is. */
  readonly rainDue: number | null
}

/** How to drive a race without a player. */
export interface RaceStrategy {
  readonly start: TireCompound
  /** Asked once a lap, just before the line. Returns the tires to stop for, or null. */
  stopFor(state: SimState, race: RaceConditions): TireCompound | null
}

export interface RivalSpec {
  readonly name: string
  /** The plan in a few words, as the pit wall would describe it. */
  readonly note: string
  readonly strategy: RaceStrategy
}

interface TeamPlan {
  readonly start: TireCompound
  /** Seconds after the rain is due from which to stop for intermediates. Negative is before. */
  readonly intersFrom: number
  /** How wet the track must be first. */
  readonly intersAbove: number
  /** Once the rain has stopped, how dry the track must be to go back to dry tires. */
  readonly dryBelow: number
  /** Dry tires for the next stint, unless it's a long or short one. */
  readonly dryTires: TireCompound
  /** Tire wear at which to stop on a dry track. */
  readonly wearLimit: number
}

/** With less rain than this to come, intermediates aren't worth the stop. In seconds. */
const MIN_RAIN_LEFT = 60
/** With less than this to go, leaving intermediates costs more than it gains. In metres, like those below. */
const MIN_LEFT = 15_600
/** The same for swapping worn dry tires, which are slower but still the right kind. */
const MIN_LEFT_WORN = 26_000
/** Stints longer than this are too much for mediums. On a track that wears them faster, it's shorter. */
const MEDIUM_STINT = 52_000
/** The same for softs. */
const SOFT_STINT = 31_200

/**
 * Stops for the rain and after it, or once for fresh tires if the track stays dry enough.
 * These teams know when real rain starts and stops, but not that a forecast is a false alarm
 * until everyone does.
 */
export function teamStrategy(plan: TeamPlan): RaceStrategy {
  return {
    start: plan.start,
    stopFor({ raceTime, lap, tires }, race) {
      const { track, shower, rainDue, raceLaps } = race
      const metresLeft = (raceLaps - lap) * track.length
      const dryTires =
        metresLeft * track.wear.medium > MEDIUM_STINT
          ? 'hard'
          : metresLeft * track.wear.soft <= SOFT_STINT
            ? 'soft'
            : plan.dryTires
      const wetness = wetnessAt(shower, raceTime)
      const ruledOut = isRuledOut(race, raceTime)
      const rainEnd = shower === null ? Infinity : shower.start + shower.duration

      if (tires.compound === 'inter') {
        const over = ruledOut || (raceTime >= rainEnd && wetness <= plan.dryBelow)
        return over && metresLeft >= MIN_LEFT ? dryTires : null
      }
      if (rainDue !== null && !ruledOut) {
        const goodTime = raceTime >= rainDue + plan.intersFrom && raceTime < rainEnd - MIN_RAIN_LEFT
        if (goodTime && wetness >= plan.intersAbove) return 'inter'
        // Until it's clear how wet it gets, a stop for dry tires could be wasted.
        if (raceTime < rainDue + WETTING_TIME) return null
      }
      return tires.wear >= plan.wearLimit && metresLeft >= MIN_LEFT_WORN ? dryTires : null
    },
  }
}

/** Follows a finished race's stints, whatever the weather. Repeats that race exactly. */
export function planStrategy(plan: readonly Stint[]): RaceStrategy {
  const stops = new Map<number, TireCompound>()
  let lastLap = 0
  plan.forEach(({ compound, laps }, i) => {
    if (i > 0) stops.set(lastLap, compound)
    lastLap += laps
  })
  return { start: plan[0].compound, stopFor: ({ lap }) => stops.get(lap) ?? null }
}

export const DEFAULT_RIVALS: readonly RivalSpec[] = [
  {
    name: 'A',
    note: 'early inters',
    strategy: teamStrategy({
      start: 'medium',
      intersFrom: -105,
      intersAbove: 0,
      dryBelow: 0.5,
      dryTires: 'medium',
      wearLimit: 0.44,
    }),
  },
  {
    name: 'B',
    note: 'soft start',
    strategy: teamStrategy({
      start: 'soft',
      intersFrom: 0,
      intersAbove: 0,
      dryBelow: 0.1,
      dryTires: 'hard',
      wearLimit: 0.5,
    }),
  },
  {
    name: 'C',
    note: 'late inters',
    strategy: teamStrategy({
      start: 'hard',
      intersFrom: 0,
      intersAbove: 0.8,
      dryBelow: 0.5,
      dryTires: 'medium',
      wearLimit: 0.53,
    }),
  },
]

/** Metres before the line at which a strategy is asked about stopping. */
const CALL_DISTANCE = 200
/** Seconds simulated at a time. Short enough that no car can pass the whole call zone. */
const CALL_INTERVAL = 0.25

/**
 * Drives a whole race at once. Rivals don't react to other cars, so it can be done in
 * advance. Pass `rainDue` when the forecast differs from the rain that falls.
 */
export function driveStrategy(
  config: SimConfig,
  strategy: RaceStrategy,
  rainDue: number | null = config.shower?.start ?? null,
): readonly LapRecord[] {
  const race: RaceConditions = { ...config, rainDue }
  const sim = createSimulation({ ...config, startingCompound: strategy.start })
  let askedOnLap = 0
  let state = sim.getState()
  while (!state.finished) {
    state = sim.advance(CALL_INTERVAL)
    if (state.lap === askedOnLap || state.distance < config.track.length - CALL_DISTANCE) continue
    askedOnLap = state.lap
    const compound = strategy.stopFor(state, race)
    if (compound !== null) sim.requestBox(compound)
  }
  return state.laps
}
