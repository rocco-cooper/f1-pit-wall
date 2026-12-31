import { createSimulation, type LapRecord, type SimConfig, type SimState } from './simulation'
import type { TireCompound } from './tires'

/** How to drive a race without a player. */
export interface RaceStrategy {
  readonly start: TireCompound
  /** Asked once a lap, just before the line. Returns the tires to stop for, or null. */
  stopFor(state: SimState, config: SimConfig): TireCompound | null
}

export interface RivalSpec {
  readonly name: string
  /** The plan in a few words, as the pit wall would describe it. */
  readonly note: string
  readonly strategy: RaceStrategy
}

interface RainPlan {
  readonly start: TireCompound
  /** Seconds after the rain starts from which to stop for intermediates. Negative is before. */
  readonly intersFrom: number
  /** Seconds after the rain ends from which to go back to dry tires. */
  readonly dryFrom: number
  readonly dryTires: TireCompound
}

/** With less rain than this to come, intermediates aren't worth the stop. In seconds. */
const MIN_RAIN_LEFT = 60
/** With fewer laps than this to go, a stop for dry tires costs more than it gains. */
const MIN_LAPS_LEFT = 3

/**
 * Stops once for the rain and once after it. These teams know the real times of the
 * shower, not just the forecast.
 */
export function rainStrategy({ start, intersFrom, dryFrom, dryTires }: RainPlan): RaceStrategy {
  return {
    start,
    stopFor({ raceTime, lap, tires }, { shower, raceLaps }) {
      if (shower === null) return null
      const end = shower.start + shower.duration
      if (tires.compound === 'inter') {
        return raceTime >= end + dryFrom && raceLaps - lap >= MIN_LAPS_LEFT ? dryTires : null
      }
      const rainComing = raceTime >= shower.start + intersFrom && raceTime < end - MIN_RAIN_LEFT
      return rainComing ? 'inter' : null
    },
  }
}

export const DEFAULT_RIVALS: readonly RivalSpec[] = [
  {
    name: 'A',
    note: 'early inters',
    strategy: rainStrategy({
      start: 'medium',
      intersFrom: -60,
      dryFrom: 120,
      dryTires: 'medium',
    }),
  },
  {
    name: 'B',
    note: 'soft start',
    strategy: rainStrategy({ start: 'soft', intersFrom: 0, dryFrom: 180, dryTires: 'hard' }),
  },
  {
    name: 'C',
    note: 'late inters',
    strategy: rainStrategy({ start: 'hard', intersFrom: 75, dryFrom: 120, dryTires: 'medium' }),
  },
]

/** Metres before the line at which a strategy is asked about stopping. */
const CALL_DISTANCE = 200
/** Seconds simulated at a time. Short enough that no car can pass the whole call zone. */
const CALL_INTERVAL = 0.25

/** Drives a whole race at once. Rivals don't react to other cars, so it can be done in advance. */
export function driveStrategy(config: SimConfig, strategy: RaceStrategy): readonly LapRecord[] {
  const sim = createSimulation({ ...config, startingCompound: strategy.start })
  let askedOnLap = 0
  let state = sim.getState()
  while (!state.finished) {
    state = sim.advance(CALL_INTERVAL)
    if (state.lap === askedOnLap || state.distance < config.track.length - CALL_DISTANCE) continue
    askedOnLap = state.lap
    const compound = strategy.stopFor(state, config)
    if (compound !== null) sim.requestBox(compound)
  }
  return state.laps
}
