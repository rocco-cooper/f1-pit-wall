import { expect, it } from 'vitest'
import { bestPlan } from '../bestPlan'
import { DEFAULT_CAR } from '../car'
import { stintsOf, totalTime } from '../result'
import { DEFAULT_RIVALS, driveStrategy, planStrategy } from '../rivals'
import type { SimConfig } from '../simulation'
import { createWeather } from '../weather'
import { circuitById } from './circuits'

// Retuning the car, tires or tracks changes these. Update them only when that's intended.
it.each([
  { id: 'monaco', race: 104, plan: 'M10-M10' },
  { id: 'monaco', race: 100, plan: 'M5-I5-M10' },
  { id: 'spa', race: 104, plan: 'M5-H8' },
  { id: 'spa', race: 100, plan: 'M3-I3-H7' },
])('the best plan for race $race at $id is $plan', ({ id, race, plan }) => {
  const { track, pit, raceLaps } = circuitById(id)!
  const { shower, rainDue } = createWeather(race)
  const config: SimConfig = {
    track,
    car: DEFAULT_CAR,
    pit,
    startingCompound: 'medium',
    startingFuel: 100,
    raceLaps,
    shower,
  }
  const best = bestPlan(config)
  const stints = stintsOf(best)
  const rivals = DEFAULT_RIVALS.map(({ strategy }) => driveStrategy(config, strategy, rainDue))
  for (const laps of rivals) expect(totalTime(best)).toBeLessThanOrEqual(totalTime(laps))
  // A friend's car drives its plan the same way.
  expect(driveStrategy(config, planStrategy(stints))).toEqual(best)
  expect(stints.map(({ compound, laps }) => compound[0].toUpperCase() + laps).join('-')).toBe(plan)
}, 60_000)
