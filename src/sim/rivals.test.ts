import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import { stintsOf, type Stint } from './result'
import { DEFAULT_RIVALS, driveStrategy, planStrategy } from './rivals'
import { createSimulation, DEFAULT_PIT, type SimConfig } from './simulation'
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
function plansIn(shower: Shower | null, rainDue?: number) {
  return DEFAULT_RIVALS.map(({ strategy }) =>
    stintsOf(driveStrategy(configWith(shower), strategy, rainDue))
      .map(({ compound, laps }) => compound[0].toUpperCase() + laps)
      .join(' '),
  )
}

describe('rivals', () => {
  it('stop early, on time and late for the rain', () => {
    expect(plansIn({ start: 300, duration: 360, peak: 1 })).toEqual(['M3 I8 M9', 'S5 I7 H8', 'H6 I4 M10'])
  })

  it('follow the rain to wherever it falls', () => {
    const start = 700
    for (const { strategy } of DEFAULT_RIVALS) {
      const laps = driveStrategy(configWith({ start, duration: 300, peak: 1 }), strategy)
      const firstOnInters = laps.findIndex((lap) => lap.compound === 'inter')
      const stopAt = laps.slice(0, firstOnInters).reduce((total, lap) => total + lap.time, 0)
      expect(stopAt).toBeGreaterThan(start - 120)
      expect(stopAt).toBeLessThan(start + 180)
    }
  })

  it('stay on inters when the track dries too late to be worth a stop', () => {
    for (const plan of plansIn({ start: 840, duration: 420, peak: 1 })) expect(plan).toMatch(/ I\d+$/)
  })

  it('stop once for fresh tires in a dry race', () => {
    expect(plansIn(null)).toEqual(['M7 H13', 'S5 H15', 'H14 S6'])
  })

  it('stay on dry tires in light rain only if they wait for a soaked track', () => {
    const [a, b, c] = plansIn({ start: 300, duration: 360, peak: 0.4 })
    expect(a).toMatch(/ I/)
    expect(b).toMatch(/ I/)
    expect(c).toBe('H14 S6')
  })

  it('catch only the early team out with a false alarm', () => {
    const [a, b, c] = plansIn(null, 443)
    expect(a).toBe('M5 I1 H14')
    expect(b).not.toMatch(/I/)
    expect(c).toBe('H14 S6')
  })
})

describe('a replayed plan', () => {
  /** Drives a plan as the app does: uneven frames at 20x, with each stop called early in the lap. */
  function play(config: SimConfig, plan: readonly Stint[]) {
    const sim = createSimulation(config)
    let state = sim.setStartingTires(plan[0].compound)
    let next = 1
    let stopLap = plan[0].laps
    for (let frame = 0; !state.finished; frame++) {
      if (next < plan.length && state.lap === stopLap) {
        sim.requestBox(plan[next].compound)
        stopLap += plan[next].laps
        next++
      }
      state = sim.advance(0.14 + 0.26 * ((frame * 37) % 101) / 101)
    }
    return state.laps
  }

  const shower = { start: 300, duration: 360, peak: 1 }
  const plans: Record<string, Stint[]> = {
    'through rain': [
      { compound: 'medium', laps: 5 },
      { compound: 'inter', laps: 6 },
      { compound: 'medium', laps: 9 },
    ],
    'with a stop for the same tires': [
      { compound: 'hard', laps: 10 },
      { compound: 'hard', laps: 10 },
    ],
    'with a stop before the final lap': [
      { compound: 'medium', laps: 19 },
      { compound: 'soft', laps: 1 },
    ],
    'without a stop': [{ compound: 'hard', laps: 20 }],
  }

  it.each(Object.entries(plans))('repeats a race %s exactly', (_, plan) => {
    const config = configWith(shower)
    const played = play(config, plan)
    expect(stintsOf(played)).toEqual(plan)
    expect(driveStrategy(config, planStrategy(plan))).toEqual(played)
  })
})
