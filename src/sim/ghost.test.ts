import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import { gapToGhost, ghostDistance } from './ghost'
import {
  createSimulation,
  DEFAULT_PIT,
  FIXED_STEP,
  type SimState,
  type Simulation,
} from './simulation'
import { pointAt } from './track'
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

/** Runs until the given lap begins, returning every state before it. */
function runToLap(sim: Simulation, lap: number): SimState[] {
  const states: SimState[] = []
  while (sim.getState().lap < lap) {
    states.push(sim.getState())
    sim.advance(FIXED_STEP)
  }
  return states
}

const gapOf = ({ fastestLap, distance, lapTime }: SimState) =>
  gapToGhost(fastestLap!, testCircuit, distance, lapTime)

describe('ghost lap', () => {
  it('does not exist until a lap is completed', () => {
    const sim = create()
    for (const { fastestLap } of runToLap(sim, 2)) expect(fastestLap).toBeNull()
    const { fastestLap, laps } = sim.getState()
    expect(fastestLap).toMatchObject({ lap: 1, time: laps[0].time })
    expect(fastestLap!.trace).toHaveLength(testCircuit.points.length)
  })

  it('starts on the line, and waits there once it has finished', () => {
    const sim = create()
    runToLap(sim, 3)
    const ghost = sim.getState().fastestLap!
    expect(ghostDistance(ghost, testCircuit, 0)).toBe(0)
    expect(ghostDistance(ghost, testCircuit, ghost.time - 0.01)).toBeGreaterThan(5190)
    expect(ghostDistance(ghost, testCircuit, ghost.time)).toBe(0)
    expect(ghostDistance(ghost, testCircuit, ghost.time + 30)).toBe(0)
  })

  it('follows the path the car really drove', () => {
    const sim = create()
    runToLap(sim, 2)
    const driven = runToLap(sim, 3)
    const ghost = sim.getState().fastestLap!
    expect(ghost.lap).toBe(2)
    for (const { lapTime, distance } of driven) {
      const real = pointAt(testCircuit, distance)
      const replayed = pointAt(testCircuit, ghostDistance(ghost, testCircuit, lapTime))
      expect(Math.hypot(replayed.x - real.x, replayed.y - real.y)).toBeLessThan(1)
    }
  })

  it('is replaced by a faster lap but not by a slower one', () => {
    const sim = create()
    runToLap(sim, 3)
    const afterFaster = sim.getState()
    expect(afterFaster.laps[1].time).toBeLessThan(afterFaster.laps[0].time)
    expect(afterFaster.fastestLap!.lap).toBe(2)

    runToLap(sim, 4)
    const afterSlower = sim.getState()
    expect(afterSlower.laps[2].time).toBeGreaterThan(afterSlower.laps[1].time)
    expect(afterSlower.fastestLap).toBe(afterFaster.fastestLap)
  })

  it('is cleared by reset', () => {
    const sim = create()
    runToLap(sim, 2)
    sim.advance(10)
    const { fastestLap, trace } = sim.reset()
    expect(fastestLap).toBeNull()
    expect(trace).toEqual([0])
  })
})

describe('gap to the ghost', () => {
  it('ends the lap equal to the difference in lap times', () => {
    const sim = create()
    for (const lap of [3, 4]) {
      runToLap(sim, lap - 1)
      const last = runToLap(sim, lap).at(-1)!
      const difference = sim.getState().lastLapTime! - last.fastestLap!.time
      expect(Math.abs(gapOf(last) - difference)).toBeLessThan(0.005)
    }
  })

  it('grows by exactly the time spent in the pits', () => {
    const sim = create()
    runToLap(sim, 2)
    sim.requestBox('hard')
    runToLap(sim, 3)
    const before = sim.getState()
    const after = sim.advance(10)
    expect(after.pitTimeLeft).toBeGreaterThan(0)
    expect(gapOf(after) - gapOf(before)).toBeCloseTo(after.lapTime - before.lapTime, 9)
    expect(after.lapTime - before.lapTime).toBeCloseTo(10, 1)
  })
})

describe('recording', () => {
  // Measured before ghost laps were added. Update these if you retune the car or tires.
  it('does not change the lap times', () => {
    const sim = create()
    runToLap(sim, 3)
    sim.requestBox('soft')
    runToLap(sim, 6)
    const expected = [75.541231, 71.327027, 71.801555, 92.816165, 70.395952]
    sim.getState().laps.forEach((lap, i) => expect(lap.time).toBeCloseTo(expected[i], 5))
    expect(sim.getState().laps).toHaveLength(expected.length)
  })
})
