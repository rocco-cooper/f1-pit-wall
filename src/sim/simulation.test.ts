import { describe, expect, it } from 'vitest'
import { computeCornerLimits, DEFAULT_CAR, speedLimitAt } from './car'
import {
  createSimulation,
  DEFAULT_PIT,
  FIXED_STEP,
  initialState,
  type SimConfig,
} from './simulation'
import { tireGrip } from './tires'
import { buildTrack, pointAt } from './track'
import { testCircuit } from './tracks/testCircuit'

const CONFIG: SimConfig = {
  track: testCircuit,
  car: DEFAULT_CAR,
  pit: DEFAULT_PIT,
  startingCompound: 'medium',
  startingFuel: 100,
  raceLaps: 100,
  shower: null,
}
const create = () => createSimulation(CONFIG)

describe('track', () => {
  it('is a closed loop with evenly spaced samples of the requested length', () => {
    const { points, spacing } = testCircuit
    points.forEach((p, i) => {
      const next = points[(i + 1) % points.length]
      const gap = Math.hypot(next.x - p.x, next.y - p.y)
      expect(Math.abs(gap - spacing)).toBeLessThan(0.1)
    })
    expect(points.length * spacing).toBeCloseTo(5200)
  })

  it('wraps positions around the lap', () => {
    const a = pointAt(testCircuit, 100)
    for (const b of [pointAt(testCircuit, 5300), pointAt(testCircuit, -5100)]) {
      expect(b.x).toBeCloseTo(a.x)
      expect(b.y).toBeCloseTo(a.y)
    }
  })

  it('measures the curvature of a circle', () => {
    const circle = buildTrack({
      name: 'Circle',
      length: 2 * Math.PI * 100,
      controlPoints: Array.from({ length: 24 }, (_, i) => ({
        x: Math.cos((i / 24) * 2 * Math.PI),
        y: Math.sin((i / 24) * 2 * Math.PI),
      })),
    })
    for (const k of circle.curvature) expect(Math.abs(k - 0.01)).toBeLessThan(0.0005)
  })
})

describe('simulation', () => {
  it('starts at rest on lap 1', () => {
    expect(create().getState()).toEqual(initialState(CONFIG))
  })

  it('counts laps and records a plausible lap time', () => {
    const sim = create()
    while (sim.getState().lap < 3) sim.advance(FIXED_STEP)
    const { lastLapTime, distance, lapTime } = sim.getState()
    expect(lastLapTime).toBeGreaterThan(60)
    expect(lastLapTime).toBeLessThan(110)
    expect(distance).toBeLessThan(1)
    expect(lapTime).toBeLessThan(FIXED_STEP)
  })

  it('keeps lap times consistent with total elapsed time', () => {
    const sim = create()
    let steps = 0
    while (sim.getState().lap < 2) {
      sim.advance(FIXED_STEP)
      steps++
    }
    const { lastLapTime, lapTime } = sim.getState()
    expect(lastLapTime! + lapTime).toBeCloseTo(steps * FIXED_STEP, 6)
  })

  it('respects speed limits and braking capability', () => {
    const sim = create()
    const limits = computeCornerLimits(testCircuit, DEFAULT_CAR)
    let previous = sim.getState()
    let slowestFlying = Infinity
    for (let i = 0; i < 180 / FIXED_STEP; i++) {
      const now = sim.advance(FIXED_STEP)
      const limit = speedLimitAt(testCircuit, DEFAULT_CAR, limits, tireGrip(now.tires, 0), now.distance)
      expect(now.speed).toBeLessThanOrEqual(limit + 0.1)
      expect((previous.speed - now.speed) / FIXED_STEP).toBeLessThan(DEFAULT_CAR.braking * 1.1)
      if (now.lap > 1) slowestFlying = Math.min(slowestFlying, now.speed)
      previous = now
    }
    expect(slowestFlying).toBeLessThan(DEFAULT_CAR.topSpeed * 0.6)
  })

  it('gives the same result at any frame rate', () => {
    const slow = create()
    const fast = create()
    // Half a step extra keeps rounding from deciding whether the last step runs.
    slow.advance(FIXED_STEP / 2)
    fast.advance(FIXED_STEP / 2)
    for (let i = 0; i < 30 * 30; i++) slow.advance(1 / 30)
    for (let i = 0; i < 144 * 30; i++) fast.advance(1 / 144)
    expect(slow.getState()).toEqual(fast.getState())
  })

  it('carries on from a saved state as if it had never stopped', () => {
    const config = { ...CONFIG, raceLaps: 3, shower: { start: 60, duration: 90, peak: 1 } }
    const straight = createSimulation(config)
    while (straight.getState().distance < 3000) straight.advance(FIXED_STEP)
    const resumed = createSimulation(config, straight.getState())
    for (const sim of [straight, resumed]) {
      sim.requestBox('inter')
      while (!sim.getState().finished) sim.advance(FIXED_STEP)
    }
    expect(resumed.getState()).toEqual(straight.getState())
    expect(resumed.reset()).toEqual(initialState(config))
  })

  it('resets tires, pit stops and any leftover partial step', () => {
    const sim = create()
    sim.requestBox('hard')
    while (sim.getState().lap < 2) sim.advance(FIXED_STEP)
    sim.requestBox('soft')
    sim.advance(FIXED_STEP * 0.9)
    sim.reset()
    expect(sim.advance(FIXED_STEP * 0.5)).toEqual(initialState(CONFIG))
  })
})
