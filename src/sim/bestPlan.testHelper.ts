import { expect } from 'vitest'
import { bestPlan } from './bestPlan'
import { DEFAULT_CAR } from './car'
import { stintsOf, totalTime } from './result'
import { createSimulation, FIXED_STEP, type PitSpec, type SimConfig, type SimState } from './simulation'
import { COMPOUNDS, type TireCompound } from './tires'
import { testCircuit } from './tracks/testCircuit'
import type { Shower } from './weather'

const ALL = Object.keys(COMPOUNDS) as TireCompound[]

interface ShortRace {
  raceLaps: number
  /** A cheap stop makes several worth it, even in so short a race. */
  pit: PitSpec
  maxStops: number
  shower: Shower | null
}

/**
 * Checks the search against trying every plan, and returns how many stops the best one makes.
 * Slow, so the tests that use it are split over two files, which run at the same time.
 */
export function expectBestOfEveryPlan({ raceLaps, pit, maxStops, shower }: ShortRace) {
  const config: SimConfig = {
    track: testCircuit,
    car: DEFAULT_CAR,
    pit,
    startingCompound: 'medium',
    startingFuel: 100,
    raceLaps,
    shower,
  }
  const expected = tryEveryPlan(config, maxStops)
  const best = bestPlan(config)
  expect(stintsOf(best)).toEqual(stintsOf(expected.laps))
  expect(totalTime(best)).toBeCloseTo(totalTime(expected.laps), 6)
  return stintsOf(best).length - 1
}

/** The quickest of every possible plan, tried one by one without skipping any. */
function tryEveryPlan(config: SimConfig, maxStops: number): SimState {
  let best: SimState | null = null
  const drive = (from: SimState, stops: number) => {
    if (from.finished) {
      if (best === null || totalTime(from.laps) < totalTime(best.laps)) best = from
      return
    }
    const choices = stops < maxStops && from.lap < config.raceLaps ? [null, ...ALL] : [null]
    for (const compound of choices) {
      const sim = createSimulation(config, from)
      if (compound !== null) sim.requestBox(compound)
      let state = from
      while (state.lap === from.lap && !state.finished) state = sim.advance(FIXED_STEP)
      drive(state, stops + (compound === null ? 0 : 1))
    }
  }
  for (const startingCompound of ALL) {
    drive(createSimulation({ ...config, startingCompound }).getState(), 0)
  }
  return best!
}
