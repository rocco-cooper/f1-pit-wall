import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import { stintsOf, totalTime } from './result'
import { createSimulation, DEFAULT_PIT, FIXED_STEP, type Simulation } from './simulation'
import { testCircuit } from './tracks/testCircuit'

const create = (raceLaps = 3) =>
  createSimulation({
    track: testCircuit,
    car: DEFAULT_CAR,
    pit: DEFAULT_PIT,
    startingCompound: 'medium',
    startingFuel: 100,
    raceLaps,
    shower: null,
  })

function runToLap(sim: Simulation, lap: number) {
  while (sim.getState().lap < lap) sim.advance(FIXED_STEP)
  return sim.getState()
}

function runToFinish(sim: Simulation) {
  while (!sim.getState().finished) sim.advance(FIXED_STEP)
  return sim.getState()
}

describe('race finish', () => {
  it('ends when the last lap is completed, with the car on the line', () => {
    const sim = create()
    expect(runToLap(sim, 3).finished).toBe(false)
    const end = runToFinish(sim)
    expect(end.laps.map((l) => l.lap)).toEqual([1, 2, 3])
    expect(end).toMatchObject({ lap: 3, distance: 0, speed: 0 })
    expect(end.lapTime).toBe(end.lastLapTime)
  })

  it('changes nothing afterwards', () => {
    const sim = create()
    const end = runToFinish(sim)
    expect(sim.advance(100)).toBe(end)
    expect(sim.requestBox('hard')).toBe(end)
  })

  it('gives the same result however far each frame advances', () => {
    const inOneGo = create()
    expect(inOneGo.advance(1000)).toEqual(runToFinish(create()))
  })

  it('drives the same laps as a longer race', () => {
    expect(runToFinish(create(3)).laps).toEqual(runToLap(create(5), 4).laps)
  })

  it('refuses a stop on the final lap but not on the one before', () => {
    const sim = create()
    runToLap(sim, 2)
    expect(sim.requestBox('hard').boxRequest).toBe('hard')
    expect(runToLap(sim, 3).tires.compound).toBe('hard')
    expect(sim.requestBox('soft').boxRequest).toBeNull()
  })

  it('starts again after a reset', () => {
    const sim = create()
    const first = runToFinish(sim)
    expect(sim.reset()).toMatchObject({ finished: false, lap: 1, laps: [] })
    expect(runToFinish(sim)).toEqual(first)
  })

  it('rejects a race length that could never finish', () => {
    for (const laps of [0, -1, 2.5, NaN]) expect(() => create(laps)).toThrow()
  })
})

describe('race result', () => {
  it('has a total matching the race clock', () => {
    const { laps, raceTime } = runToFinish(create())
    // The clock runs to the end of the step in which the car finishes.
    expect(Math.abs(totalTime(laps) - raceTime)).toBeLessThan(FIXED_STEP + 1e-6)
  })

  it('splits the laps into stints at each stop, even onto the same compound', () => {
    const sim = create(5)
    expect(stintsOf(sim.getState().laps)).toEqual([])
    runToLap(sim, 2)
    sim.requestBox('medium')
    runToLap(sim, 4)
    sim.requestBox('soft')
    expect(stintsOf(runToFinish(sim).laps)).toEqual([
      { compound: 'medium', laps: 2 },
      { compound: 'medium', laps: 2 },
      { compound: 'soft', laps: 1 },
    ])
  })
})
