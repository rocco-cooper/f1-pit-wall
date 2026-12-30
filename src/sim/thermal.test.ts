import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import {
  createSimulation,
  DEFAULT_PIT,
  FIXED_STEP,
  type SimState,
  type Simulation,
} from './simulation'
import {
  AMBIENT_TEMP,
  BLANKET_TEMP,
  nextBrakeTemp,
  nextTireTemp,
  STARTING_BRAKE_TEMP,
  tempGrip,
  TIRE_WINDOW,
  type ThermalLoad,
} from './thermal'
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

/** Every state from the start of one lap to the start of another. */
function recordLaps(sim: Simulation, from: number, to: number): SimState[] {
  const states: SimState[] = []
  while (sim.getState().lap < to) {
    const state = sim.advance(FIXED_STEP)
    if (state.lap >= from && state.lap < to) states.push(state)
  }
  return states
}

const straight: ThermalLoad = { brakingWork: 0, corneringWork: 0, speed: 80 }
const braking: ThermalLoad = { brakingWork: 10, corneringWork: 0, speed: 60 }
const cornering: ThermalLoad = { brakingWork: 0, corneringWork: 10, speed: 40 }

describe('temperature model', () => {
  it('heats tires when braking and cornering, and cools them on straights', () => {
    expect(nextTireTemp(90, braking, FIXED_STEP)).toBeGreaterThan(90)
    expect(nextTireTemp(90, cornering, FIXED_STEP)).toBeGreaterThan(90)
    expect(nextTireTemp(90, straight, FIXED_STEP)).toBeLessThan(90)
  })

  it('heats brakes only when braking', () => {
    expect(nextBrakeTemp(400, braking, FIXED_STEP)).toBeGreaterThan(400)
    expect(nextBrakeTemp(400, cornering, FIXED_STEP)).toBeLessThan(400)
    expect(nextBrakeTemp(400, straight, FIXED_STEP)).toBeLessThan(400)
  })

  it('cools faster with more airflow', () => {
    const parked = { ...straight, speed: 0 }
    for (const next of [nextTireTemp, nextBrakeTemp]) {
      expect(next(400, straight, FIXED_STEP)).toBeLessThan(next(400, parked, FIXED_STEP))
    }
  })

  it('cools towards ambient, never below it', () => {
    let temp = 600
    for (let t = 0; t < 600; t += FIXED_STEP) temp = nextBrakeTemp(temp, straight, FIXED_STEP)
    expect(temp).toBeGreaterThanOrEqual(AMBIENT_TEMP)
    expect(temp).toBeCloseTo(AMBIENT_TEMP, 3)
  })
})

describe('tire temperature window', () => {
  it('gives full grip inside the window, including its edges', () => {
    for (const temp of [TIRE_WINDOW.min, 95, TIRE_WINDOW.max]) expect(tempGrip(temp)).toBe(1)
  })

  it('takes a little more grip the further outside it gets, up to a cap', () => {
    for (const [near, far] of [
      [80, 70],
      [110, 120],
    ]) {
      expect(tempGrip(near)).toBeLessThan(1)
      expect(tempGrip(far)).toBeLessThan(tempGrip(near))
    }
    expect(tempGrip(-1000)).toBeGreaterThan(0.9)
    expect(tempGrip(1000)).toBeGreaterThan(0.9)
  })
})

describe('temperatures on track', () => {
  it('warms new tires into their window within two laps', () => {
    const sim = create()
    expect(sim.getState().tires.temperature).toBe(BLANKET_TEMP)
    const lap3 = recordLaps(sim, 3, 4)
    const mean = lap3.reduce((sum, s) => sum + s.tires.temperature, 0) / lap3.length
    expect(mean).toBeGreaterThan(TIRE_WINDOW.min)
    expect(mean).toBeLessThan(TIRE_WINDOW.max)
  })

  it('heats brakes in heavy braking and cools them under acceleration', () => {
    const lap = recordLaps(create(), 2, 3)
    let brakingSteps = 0
    for (let i = 1; i < lap.length; i++) {
      const slowing = (lap[i - 1].speed - lap[i].speed) / FIXED_STEP
      const change = lap[i].brakeTemp - lap[i - 1].brakeTemp
      if (slowing > 15) {
        brakingSteps++
        expect(change).toBeGreaterThan(0)
      } else if (slowing < 0) {
        expect(change).toBeLessThan(0)
      }
    }
    expect(brakingSteps).toBeGreaterThan(100)
  })

  it('cools the brakes during a stop, and fits tires at blanket temperature', () => {
    const sim = create()
    sim.requestBox('hard')
    while (sim.getState().pitTimeLeft === 0) sim.advance(FIXED_STEP)
    const arrival = sim.getState()
    const later = sim.advance(10)
    expect(later.brakeTemp).toBeLessThan(arrival.brakeTemp)
    expect(later.tires.temperature).toBe(BLANKET_TEMP)
  })

  it('goes back to starting temperatures on reset', () => {
    const sim = create()
    sim.advance(60)
    const { brakeTemp, tires } = sim.reset()
    expect(brakeTemp).toBe(STARTING_BRAKE_TEMP)
    expect(tires.temperature).toBe(BLANKET_TEMP)
  })
})
