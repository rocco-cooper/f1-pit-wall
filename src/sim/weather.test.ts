import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import { createSimulation, DEFAULT_PIT, FIXED_STEP, initialState, type SimConfig } from './simulation'
import { COMPOUNDS, freshTires, tireGrip, type TireCompound } from './tires'
import { testCircuit } from './tracks/testCircuit'
import {
  DEFAULT_SHOWER,
  DRYING_TIME,
  forecastAt,
  wetnessAt,
  WETTING_TIME,
  type Shower,
} from './weather'

const configWith = (startingCompound: TireCompound, shower: Shower | null): SimConfig => ({
  track: testCircuit,
  car: DEFAULT_CAR,
  pit: DEFAULT_PIT,
  startingCompound,
  startingFuel: 100,
  raceLaps: 100,
  shower,
})

/** Total time for 14 laps, stopping at the end of the given laps. */
function raceTime(
  startingCompound: TireCompound,
  stops: Record<number, TireCompound>,
  shower: Shower | null,
) {
  const sim = createSimulation(configWith(startingCompound, shower))
  for (let lap = 1; lap <= 14; lap++) {
    if (stops[lap]) sim.requestBox(stops[lap])
    while (sim.getState().lap === lap) sim.advance(FIXED_STEP)
  }
  return sim.getState().laps.reduce((total, { time }) => total + time, 0)
}

const { start, duration } = DEFAULT_SHOWER
const end = start + duration

describe('track wetness', () => {
  it('rises in the rain, then falls until the track is dry', () => {
    expect(wetnessAt(DEFAULT_SHOWER, 0)).toBe(0)
    expect(wetnessAt(DEFAULT_SHOWER, start)).toBe(0)
    expect(wetnessAt(DEFAULT_SHOWER, start + WETTING_TIME / 2)).toBeCloseTo(0.5)
    expect(wetnessAt(DEFAULT_SHOWER, start + WETTING_TIME)).toBe(1)
    expect(wetnessAt(DEFAULT_SHOWER, end)).toBe(1)
    expect(wetnessAt(DEFAULT_SHOWER, end + DRYING_TIME / 2)).toBeCloseTo(0.5)
    expect(wetnessAt(DEFAULT_SHOWER, end + DRYING_TIME)).toBe(0)
  })

  it('stays between dry and fully wet', () => {
    for (let t = 0; t < end + 2 * DRYING_TIME; t++) {
      expect(wetnessAt(DEFAULT_SHOWER, t)).toBeGreaterThanOrEqual(0)
      expect(wetnessAt(DEFAULT_SHOWER, t)).toBeLessThanOrEqual(1)
    }
  })

  it('never fully soaks the track in a short shower', () => {
    const short: Shower = { start: 10, duration: WETTING_TIME / 2 }
    expect(wetnessAt(short, 10 + WETTING_TIME / 2)).toBeCloseTo(0.5)
    expect(wetnessAt(short, 10 + WETTING_TIME)).toBeLessThan(0.5)
  })

  it('is always zero without a shower', () => {
    expect(wetnessAt(null, 1000)).toBe(0)
  })
})

describe('forecast', () => {
  it('counts down to the rain, then to its end, then reports drying', () => {
    expect(forecastAt(DEFAULT_SHOWER, start - 40)).toEqual({ phase: 'rain-expected', seconds: 40 })
    expect(forecastAt(DEFAULT_SHOWER, start)).toEqual({ phase: 'raining', seconds: duration })
    expect(forecastAt(DEFAULT_SHOWER, end - 5)).toEqual({ phase: 'raining', seconds: 5 })
    expect(forecastAt(DEFAULT_SHOWER, end)).toEqual({ phase: 'drying' })
    expect(forecastAt(DEFAULT_SHOWER, end + DRYING_TIME)).toEqual({ phase: 'dry' })
    expect(forecastAt(null, 0)).toEqual({ phase: 'dry' })
  })
})

describe('tires in the wet', () => {
  it('favours dry compounds on a dry track and intermediates on a wet one', () => {
    const inter = freshTires('inter')
    for (const compound of ['soft', 'medium', 'hard'] as const) {
      const dry = freshTires(compound)
      expect(tireGrip(dry, 0)).toBeGreaterThan(tireGrip(inter, 0))
      expect(tireGrip(dry, 1)).toBeLessThan(tireGrip(inter, 1))
      expect(tireGrip(dry, 0.5)).toBeLessThan(tireGrip(dry, 0.1))
    }
  })

  it('reaches the rated wet grip at full wetness', () => {
    const warm = { ...freshTires('inter'), temperature: 95 }
    expect(tireGrip(warm, 1)).toBeCloseTo(COMPOUNDS.inter.wetGrip)
  })
})

describe('strategy', () => {
  const switchToInters = { 5: 'inter', 11: 'hard' } as const

  it('rewards stopping for intermediates in the shower', () => {
    const stayOut = raceTime('hard', {}, DEFAULT_SHOWER)
    expect(raceTime('hard', switchToInters, DEFAULT_SHOWER)).toBeLessThan(stayOut - 10)
  })

  it('makes the same stops a loss in a dry race', () => {
    expect(raceTime('hard', switchToInters, null)).toBeGreaterThan(raceTime('hard', {}, null))
  })
})

describe('race clock', () => {
  it('keeps running in the pits', () => {
    const sim = createSimulation(configWith('medium', DEFAULT_SHOWER))
    sim.requestBox('inter')
    while (sim.getState().pitTimeLeft === 0) sim.advance(FIXED_STEP)
    const before = sim.getState().raceTime
    const after = sim.advance(10)
    expect(after.pitTimeLeft).toBeGreaterThan(0)
    expect(after.raceTime - before).toBeCloseTo(10, 1)
  })

  it('goes back to a dry track before the same shower on reset', () => {
    const config = configWith('medium', DEFAULT_SHOWER)
    const sim = createSimulation(config)
    expect(wetnessAt(DEFAULT_SHOWER, sim.advance(start + WETTING_TIME).raceTime)).toBeGreaterThan(0.9)
    expect(sim.reset()).toEqual(initialState(config))
    expect(sim.getState().raceTime).toBe(0)
  })

  it('gives the same wet race at 20x as at 1x', () => {
    const run = (framesPerSecond: number) => {
      const sim = createSimulation(configWith('medium', DEFAULT_SHOWER))
      // Half a step extra keeps rounding from deciding whether the last step runs.
      sim.advance(FIXED_STEP / 2)
      for (let i = 0; i < 480 * framesPerSecond; i++) sim.advance(1 / framesPerSecond)
      return sim.getState()
    }
    expect(run(60 / 20)).toEqual(run(60))
  })
})
