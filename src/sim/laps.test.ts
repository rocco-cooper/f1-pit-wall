import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import { createSimulation, DEFAULT_PIT, FIXED_STEP, type Simulation } from './simulation'
import { testCircuit } from './tracks/testCircuit'

const create = () =>
  createSimulation({
    track: testCircuit,
    car: DEFAULT_CAR,
    pit: DEFAULT_PIT,
    startingCompound: 'medium',
    startingFuel: 100,
    raceLaps: 100,
    shower: null,
  })

function runToLap(sim: Simulation, lap: number) {
  while (sim.getState().lap < lap) sim.advance(FIXED_STEP)
  return sim.getState()
}

describe('lap history', () => {
  it('starts empty and adds one record per completed lap', () => {
    const sim = create()
    expect(sim.getState().laps).toEqual([])
    for (let completed = 1; completed <= 3; completed++) {
      const { laps, lastLapTime } = runToLap(sim, completed + 1)
      expect(laps.map((l) => l.lap)).toEqual([1, 2, 3].slice(0, completed))
      expect(laps.at(-1)!.time).toBe(lastLapTime)
    }
  })

  it('records the tires a lap was driven on, not the set fitted after it', () => {
    const sim = create()
    runToLap(sim, 2)
    sim.requestBox('hard')
    const { laps, tires } = runToLap(sim, 3)
    expect(tires).toMatchObject({ compound: 'hard', wear: 0 })
    expect(laps[1].compound).toBe('medium')
    expect(laps[1].wear).toBeGreaterThan(laps[0].wear)
  })

  it('marks only the lap whose time includes the stop', () => {
    const sim = create()
    runToLap(sim, 2)
    sim.requestBox('hard')
    const { laps } = runToLap(sim, 5)
    expect(laps.map((l) => l.includesStop)).toEqual([false, false, true, false])
    expect(laps[2].time).toBeGreaterThan(laps[1].time + DEFAULT_PIT.laneTime)
  })

  it('is cleared by reset', () => {
    const sim = create()
    runToLap(sim, 3)
    expect(sim.reset().laps).toEqual([])
  })
})

describe('faster playback', () => {
  it('gives exactly the same race in 20x frames as in 1x frames', () => {
    const run = (framesPerSecond: number) => {
      const sim = create()
      // Half a step extra keeps rounding from deciding whether the last step runs.
      sim.advance(FIXED_STEP / 2)
      sim.requestBox('soft')
      for (let i = 0; i < 240 * framesPerSecond; i++) sim.advance(1 / framesPerSecond)
      return sim.getState()
    }
    const normal = run(60)
    expect(normal.laps.length).toBeGreaterThanOrEqual(2)
    expect(run(60 / 20)).toEqual(normal)
  })
})
