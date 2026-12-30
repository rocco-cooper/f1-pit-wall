import { describe, expect, it } from 'vitest'
import { burnFuel, DEFAULT_CAR } from './car'
import { createSimulation, DEFAULT_PIT, FIXED_STEP, type Simulation } from './simulation'
import { testCircuit } from './tracks/testCircuit'

const create = (startingFuel = 100) =>
  createSimulation({
    track: testCircuit,
    car: DEFAULT_CAR,
    pit: DEFAULT_PIT,
    startingCompound: 'medium',
    startingFuel,
    raceLaps: 100,
    shower: null,
  })

function runToLap(sim: Simulation, lap: number) {
  while (sim.getState().lap < lap) sim.advance(FIXED_STEP)
  return sim.getState()
}

const FUEL_PER_LAP = (testCircuit.length / 1000) * DEFAULT_CAR.fuelPerKm

describe('fuel', () => {
  it('burns the same amount every lap', () => {
    const sim = create()
    for (let lap = 2; lap <= 5; lap++) {
      expect(runToLap(sim, lap).fuel).toBeCloseTo(100 - (lap - 1) * FUEL_PER_LAP, 2)
    }
  })

  it('never goes below empty', () => {
    expect(burnFuel(1, DEFAULT_CAR, 1e6)).toBe(0)
  })

  it('makes a lighter car accelerate faster', () => {
    expect(create(0).advance(3).speed).toBeGreaterThan(create(100).advance(3).speed)
  })

  it('makes a lighter car slightly quicker over a lap', () => {
    const heavy = runToLap(create(100), 3).lastLapTime!
    const light = runToLap(create(10), 3).lastLapTime!
    expect(light).toBeLessThan(heavy)
    expect(heavy - light).toBeLessThan(4)
  })

  it('is not topped up in the pits', () => {
    const sim = create()
    sim.requestBox('hard')
    const stopped = runToLap(sim, 2)
    expect(sim.advance(5).fuel).toBe(stopped.fuel)
    expect(stopped.fuel).toBeCloseTo(100 - FUEL_PER_LAP, 2)
  })

  it('refills on reset', () => {
    const sim = create()
    runToLap(sim, 2)
    expect(sim.reset().fuel).toBe(100)
  })
})
