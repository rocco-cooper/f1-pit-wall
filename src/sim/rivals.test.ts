import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import { stintsOf } from './result'
import { DEFAULT_RIVALS, driveStrategy } from './rivals'
import { DEFAULT_PIT, type SimConfig } from './simulation'
import { testCircuit } from './tracks/testCircuit'
import type { Shower } from './weather'

const configWith = (shower: Shower | null): SimConfig => ({
  track: testCircuit,
  car: DEFAULT_CAR,
  pit: DEFAULT_PIT,
  startingCompound: 'medium',
  startingFuel: 100,
  raceLaps: 20,
  shower,
})

/** Each rival's race as compounds and stint lengths, such as "M4 I7 M9". */
function plansIn(shower: Shower | null) {
  return DEFAULT_RIVALS.map(({ strategy }) =>
    stintsOf(driveStrategy(configWith(shower), strategy))
      .map(({ compound, laps }) => compound[0].toUpperCase() + laps)
      .join(' '),
  )
}

describe('rivals', () => {
  it('stop early, on time and late for the rain', () => {
    expect(plansIn({ start: 300, duration: 360 })).toEqual(['M4 I7 M9', 'S5 I6 H9', 'H6 I4 M10'])
  })

  it('follow the rain to wherever it falls', () => {
    const start = 700
    for (const { strategy } of DEFAULT_RIVALS) {
      const laps = driveStrategy(configWith({ start, duration: 300 }), strategy)
      const firstOnInters = laps.findIndex((lap) => lap.compound === 'inter')
      const stopAt = laps.slice(0, firstOnInters).reduce((total, lap) => total + lap.time, 0)
      expect(stopAt).toBeGreaterThan(start - 75)
      expect(stopAt).toBeLessThan(start + 180)
    }
  })

  it('stay on inters when the track dries too late to be worth a stop', () => {
    for (const plan of plansIn({ start: 840, duration: 420 })) expect(plan).toMatch(/ I\d+$/)
  })

  it('never stop in a dry race', () => {
    expect(plansIn(null)).toEqual(['M20', 'S20', 'H20'])
  })
})
