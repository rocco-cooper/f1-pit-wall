import { describe, expect, it } from 'vitest'
import { computeCornerLimits, DEFAULT_CAR, speedLimitAt } from './car'
import { createSimulation, DEFAULT_PIT, FIXED_STEP, type Simulation } from './simulation'
import {
  COMPOUNDS,
  freshTires,
  GRIP_LOSS_WHEN_WORN,
  tireGrip,
  wearTires,
  type TireCompound,
} from './tires'
import { testCircuit } from './tracks/testCircuit'

const create = (startingCompound: TireCompound = 'medium') =>
  createSimulation({
    track: testCircuit,
    car: DEFAULT_CAR,
    pit: DEFAULT_PIT,
    startingCompound,
    startingFuel: 100,
    raceLaps: 100,
    shower: null,
  })

/** Runs until the given lap begins. */
function runToLap(sim: Simulation, lap: number) {
  while (sim.getState().lap < lap) sim.advance(FIXED_STEP)
  return sim.getState()
}

describe('tires', () => {
  it('trades grip for life from soft to hard', () => {
    const { soft, medium, hard } = COMPOUNDS
    expect(soft.baseGrip).toBeGreaterThan(medium.baseGrip)
    expect(medium.baseGrip).toBeGreaterThan(hard.baseGrip)
    expect(soft.wearPerKm).toBeGreaterThan(medium.wearPerKm)
    expect(medium.wearPerKm).toBeGreaterThan(hard.wearPerKm)
  })

  it('wears with distance and stops at fully worn', () => {
    const tires = wearTires(freshTires('soft'), 1000)
    expect(tires.wear).toBeCloseTo(COMPOUNDS.soft.wearPerKm)
    expect(wearTires(tires, 1e9).wear).toBe(1)
  })

  it('loses grip as it wears', () => {
    expect(tireGrip({ compound: 'hard', wear: 0, temperature: 95 }, 0)).toBe(COMPOUNDS.hard.baseGrip)
    expect(tireGrip({ compound: 'hard', wear: 1, temperature: 95 }, 0)).toBeCloseTo(
      COMPOUNDS.hard.baseGrip * (1 - GRIP_LOSS_WHEN_WORN),
    )
  })
})

describe('speed limits', () => {
  it('match a full recalculation for the reduced grip', () => {
    const grip = 0.7
    const weakerCar = {
      ...DEFAULT_CAR,
      cornering: DEFAULT_CAR.cornering * grip,
      braking: DEFAULT_CAR.braking * grip,
    }
    const base = computeCornerLimits(testCircuit, DEFAULT_CAR)
    const recalculated = computeCornerLimits(testCircuit, weakerCar)
    for (let d = 0; d < testCircuit.length; d += 13) {
      expect(speedLimitAt(testCircuit, DEFAULT_CAR, base, grip, d)).toBeCloseTo(
        speedLimitAt(testCircuit, weakerCar, recalculated, 1, d),
      )
    }
  })
})

describe('degradation over a stint', () => {
  it('wears by the distance driven', () => {
    const { tires } = runToLap(create('medium'), 4)
    const km = (3 * testCircuit.length) / 1000
    expect(tires.wear).toBeCloseTo(km * COMPOUNDS.medium.wearPerKm, 3)
  })

  it('makes every flying lap slower than the one before', () => {
    const sim = create('soft')
    let previous = runToLap(sim, 3).lastLapTime!
    for (let lap = 4; lap <= 9; lap++) {
      const current = runToLap(sim, lap).lastLapTime!
      expect(current).toBeGreaterThan(previous)
      previous = current
    }
  })

  it('makes softs quickest at first and hards quickest late on', () => {
    const lapTime = (compound: TireCompound, lap: number) =>
      runToLap(create(compound), lap + 1).lastLapTime!
    expect(lapTime('soft', 2)).toBeLessThan(lapTime('medium', 2))
    expect(lapTime('medium', 2)).toBeLessThan(lapTime('hard', 2))
    expect(lapTime('hard', 12)).toBeLessThan(lapTime('medium', 12))
    expect(lapTime('medium', 12)).toBeLessThan(lapTime('soft', 12))
  })
})

describe('pit stop', () => {
  it('waits for the end of the lap, then fits fresh tires', () => {
    const sim = create('soft')
    sim.advance(20)
    sim.requestBox('hard')
    const before = sim.advance(1)
    expect(before.tires.compound).toBe('soft')
    expect(before.pitTimeLeft).toBe(0)
    expect(before.speed).toBeGreaterThan(0)

    const stopped = runToLap(sim, 2)
    expect(stopped.tires).toEqual(freshTires('hard'))
    expect(stopped.boxRequest).toBeNull()
    expect(stopped.speed).toBe(0)
    expect(stopped.distance).toBe(0)
  })

  it('holds the car for exactly the pit lane time, on the new lap', () => {
    const sim = create()
    sim.requestBox('soft')
    const stopped = runToLap(sim, 2)
    expect(stopped.lapTime + stopped.pitTimeLeft).toBeCloseTo(DEFAULT_PIT.laneTime, 9)

    let state = stopped
    let released = stopped
    while (state.pitTimeLeft > 0) {
      expect(state.distance).toBe(0)
      released = state
      state = sim.advance(FIXED_STEP)
    }
    expect(released.lapTime).toBeLessThanOrEqual(DEFAULT_PIT.laneTime)
    expect(state.lapTime).toBeGreaterThanOrEqual(DEFAULT_PIT.laneTime)
    expect(state.speed).toBeGreaterThanOrEqual(DEFAULT_PIT.exitSpeed)
  })

  it('costs time on the out lap but not on the lap before', () => {
    const stopping = create()
    const stayingOut = create()
    stopping.requestBox('medium')
    expect(runToLap(stopping, 2).lastLapTime).toBe(runToLap(stayingOut, 2).lastLapTime)
    const loss = runToLap(stopping, 3).lastLapTime! - runToLap(stayingOut, 3).lastLapTime!
    expect(loss).toBeGreaterThan(DEFAULT_PIT.laneTime)
    expect(loss).toBeLessThan(DEFAULT_PIT.laneTime + 5)
  })

  it('stops only once per request', () => {
    const sim = create()
    sim.requestBox('hard')
    runToLap(sim, 2)
    const { pitTimeLeft, tires } = runToLap(sim, 3)
    expect(pitTimeLeft).toBe(0)
    expect(tires.wear).toBeGreaterThan(0)
  })

  it('uses the latest compound, and can be cancelled', () => {
    const changed = create()
    changed.requestBox('hard')
    changed.requestBox('soft')
    expect(runToLap(changed, 2).tires.compound).toBe('soft')

    const cancelled = create()
    cancelled.requestBox('hard')
    cancelled.cancelBox()
    const state = runToLap(cancelled, 2)
    expect(state.tires.compound).toBe('medium')
    expect(state.pitTimeLeft).toBe(0)
  })
})
