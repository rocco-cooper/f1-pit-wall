import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import { DEFAULT_RIVALS, driveStrategy, type RaceStrategy } from './rivals'
import { createSimulation, DEFAULT_PIT, FIXED_STEP, type SimConfig } from './simulation'
import { rivalDistance, standingsAt, type RivalRace } from './standings'
import { totalTime } from './result'
import { testCircuit } from './tracks/testCircuit'

const config: SimConfig = {
  track: testCircuit,
  car: DEFAULT_CAR,
  pit: DEFAULT_PIT,
  startingCompound: 'medium',
  startingFuel: 100,
  raceLaps: 4,
  shower: null,
}

const race = (name: string, strategy: RaceStrategy): RivalRace => ({
  name,
  laps: driveStrategy(config, strategy),
})
const softRival = race('S', { start: 'soft', stops: [] })
const hardRival = race('H', { start: 'hard', stops: [] })
/** Stops at the end of lap 2, like the player in some tests. */
const stopper = race('X', { start: 'medium', stops: [{ lap: 2, compound: 'hard' }] })

const place = (standings: ReturnType<typeof standingsAt>) => standings.map((s) => s.name ?? 'YOU')

describe('rival races', () => {
  it('follow their strategy over the whole race', () => {
    expect(stopper.laps.map((l) => l.compound)).toEqual(['medium', 'medium', 'hard', 'hard'])
    expect(stopper.laps.map((l) => l.includesStop)).toEqual([false, false, true, false])
  })

  it('include default rivals whose stops all fit in the race', () => {
    for (const { strategy } of DEFAULT_RIVALS) {
      const laps = driveStrategy({ ...config, raceLaps: 20 }, strategy)
      expect(laps).toHaveLength(20)
      expect(laps.filter((l) => l.includesStop)).toHaveLength(strategy.stops.length)
    }
  })

  it('replay where the car really was, including in the pits', () => {
    const sim = createSimulation(config)
    while (!sim.getState().finished) {
      const state = sim.advance(0.05)
      if (state.lap === 2 && state.boxRequest === null) sim.requestBox('hard')
      if (state.finished) break
      const replayed = rivalDistance(testCircuit, stopper, state.raceTime)
      const apart = Math.abs(replayed - state.distance)
      // Either side of the line is close together too.
      expect(Math.min(apart, testCircuit.length - apart)).toBeLessThan(1)
    }
  })

  it('wait on the line once finished', () => {
    expect(rivalDistance(testCircuit, softRival, 10_000)).toBe(0)
  })
})

describe('standings', () => {
  it('start level, with the player listed first', () => {
    const standings = standingsAt(testCircuit, createSimulation(config).getState(), [softRival, hardRival])
    expect(place(standings)).toEqual(['YOU', 'S', 'H'])
    expect(standings.map((s) => s.gap)).toEqual([0, 0, 0])
  })

  it('order the cars on track by grip', () => {
    const state = createSimulation(config).advance(60)
    const standings = standingsAt(testCircuit, state, [hardRival, softRival])
    expect(place(standings)).toEqual(['S', 'YOU', 'H'])
    expect(standings[0].gap).toBe(0)
    expect(standings[1].gap).toBeGreaterThan(0)
    expect(standings[2].gap).toBeGreaterThan(standings[1].gap)
  })

  it('stay level with a rival on the same strategy, through the stop', () => {
    const sim = createSimulation(config)
    while (!sim.getState().finished) {
      const state = sim.advance(0.05)
      if (state.lap === 2 && state.boxRequest === null) sim.requestBox('hard')
      const standings = standingsAt(testCircuit, state, [stopper])
      expect(place(standings)).toEqual(['YOU', 'X'])
      expect(standings[1].gap).toBe(0)
    }
  })

  it('lose about the length of a stop to a car that stays out', () => {
    const sim = createSimulation(config)
    while (sim.getState().lap < 2) sim.advance(FIXED_STEP)
    sim.requestBox('medium')
    while (sim.getState().lap < 3) sim.advance(FIXED_STEP)
    const gap = () => standingsAt(testCircuit, sim.getState(), [softRival])[1].gap
    const arriving = gap()
    expect(standingsAt(testCircuit, sim.getState(), [softRival])[1].inPits).toBe(true)
    sim.advance(DEFAULT_PIT.laneTime + 1)
    expect(sim.getState().pitTimeLeft).toBe(0)
    expect(gap() - arriving).toBeGreaterThan(DEFAULT_PIT.laneTime - 1)
    expect(gap() - arriving).toBeLessThan(DEFAULT_PIT.laneTime + 3)
  })

  it('never jump, except while passing through a stop', () => {
    const sim = createSimulation(config)
    let previous = 0
    while (!sim.getState().finished) {
      const standings = standingsAt(testCircuit, sim.advance(0.05), [softRival, hardRival])
      const gap = standings.at(-1)!.gap
      expect(Math.abs(gap - previous)).toBeLessThan(0.1)
      previous = gap
    }
  })

  it('finish with the differences in total time, even for cars still driving', () => {
    const state = createSimulation(config).advance(1000)
    const rivals = [stopper, hardRival, softRival]
    const standings = standingsAt(testCircuit, state, rivals)
    const totals = new Map(rivals.map((r) => [r.name as string | null, totalTime(r.laps)]))
    totals.set(null, totalTime(state.laps))
    const best = Math.min(...totals.values())
    const sorted = [...totals].sort((a, b) => a[1] - b[1])
    expect(standings.map((s) => s.name)).toEqual(sorted.map(([name]) => name))
    for (const { name, gap } of standings) expect(gap).toBeCloseTo(totals.get(name)! - best, 2)
  })
})

describe('starting tires', () => {
  it('can be changed on the grid and are kept by a reset', () => {
    const sim = createSimulation(config)
    expect(sim.setStartingTires('soft').tires).toMatchObject({ compound: 'soft', wear: 0 })
    sim.advance(5)
    expect(sim.reset().tires.compound).toBe('soft')
  })

  it('cannot be changed once the race has begun', () => {
    const sim = createSimulation(config)
    const state = sim.advance(5)
    expect(sim.setStartingTires('soft')).toBe(state)
    expect(sim.reset().tires.compound).toBe('medium')
  })
})
