import { describe, expect, it } from 'vitest'
import { bestPlan } from './bestPlan'
import { DEFAULT_CAR } from './car'
import { stintsOf, totalTime, type Stint } from './result'
import { DEFAULT_RIVALS, driveStrategy, planStrategy } from './rivals'
import { DEFAULT_PIT, type LapRecord, type SimConfig } from './simulation'
import { testCircuit } from './tracks/testCircuit'
import { createWeather } from './weather'

const configFor = (race: number): SimConfig => ({
  track: testCircuit,
  car: DEFAULT_CAR,
  pit: DEFAULT_PIT,
  startingCompound: 'medium',
  startingFuel: 100,
  raceLaps: 20,
  shower: createWeather(race).shower,
})

const write = (laps: readonly LapRecord[]) =>
  stintsOf(laps)
    .map(({ compound, laps }) => compound[0].toUpperCase() + laps)
    .join('-')

const SAMPLE_PLANS: Stint[][] = [
  [{ compound: 'hard', laps: 20 }],
  [
    { compound: 'medium', laps: 9 },
    { compound: 'hard', laps: 11 },
  ],
  [
    { compound: 'medium', laps: 5 },
    { compound: 'inter', laps: 6 },
    { compound: 'medium', laps: 9 },
  ],
  [
    { compound: 'soft', laps: 5 },
    { compound: 'inter', laps: 6 },
    { compound: 'hard', laps: 9 },
  ],
]

describe('the best plan', () => {
  // Retuning the car or tires changes these. Update them only when that's intended.
  it.each([
    { race: 100, kind: 'heavy rain', plan: 'S5-I5-H10', time: 1519.571 },
    { race: 104, kind: 'dry', plan: 'M9-H11', time: 1489.117 },
    { race: 1, kind: 'light rain', plan: 'M9-H11', time: 1514.171 },
    { race: 7, kind: 'early rain', plan: 'I8-H12', time: 1522.271 },
  ])('of race $race ($kind) is $plan', ({ race, plan, time }) => {
    const config = configFor(race)
    const best = bestPlan(config)
    expect(write(best)).toBe(plan)
    expect(totalTime(best)).toBeCloseTo(time, 3)

    // Driving it gives the same race, and no other car is faster.
    expect(driveStrategy(config, planStrategy(stintsOf(best)))).toEqual(best)
    const { rainDue } = createWeather(race)
    for (const { strategy } of DEFAULT_RIVALS) {
      expect(totalTime(best)).toBeLessThanOrEqual(
        totalTime(driveStrategy(config, strategy, rainDue)),
      )
    }
    for (const sample of SAMPLE_PLANS) {
      expect(totalTime(best)).toBeLessThanOrEqual(
        totalTime(driveStrategy(config, planStrategy(sample))),
      )
    }
  }, 60_000)
})
