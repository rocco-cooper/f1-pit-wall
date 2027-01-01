import { describe, expect, it } from 'vitest'
import { gapScale, spreadLabels } from './gapScale'

describe('the gap scale', () => {
  it('never zooms in past 5 s either way', () => {
    for (const gaps of [[0], [0.02, -0.3], [-4, 4]]) {
      expect(gapScale(gaps)).toEqual({ min: -5, max: 5, ticks: [-5, 5] })
    }
  })

  it('holds every gap with room to spare, and always shows zero', () => {
    for (const gaps of [[-26.8, 43.3], [20, 155], [-90, -12], [0, 400]]) {
      const { min, max } = gapScale(gaps)
      expect(min).toBeLessThan(Math.min(0, ...gaps))
      expect(max).toBeGreaterThan(Math.max(0, ...gaps))
    }
  })

  it('marks a few round gaps, leaving zero to the player', () => {
    expect(gapScale([-26.8, 43.3]).ticks).toEqual([-20, 20, 40])
    expect(gapScale([0, 155]).ticks).toEqual([50, 100, 150])
    for (let size = 1; size < 3000; size += 7) {
      const { min, max, ticks } = gapScale([-size / 3, size])
      expect(ticks.length).toBeGreaterThanOrEqual(2)
      expect(ticks.length).toBeLessThanOrEqual(7)
      expect(ticks).not.toContain(0)
      for (const tick of ticks) expect(tick >= min && tick <= max).toBe(true)
    }
  })
})

describe('labels', () => {
  it('stay put when there is room', () => {
    expect(spreadLabels([10, 60, 35], 18, 0, 100)).toEqual([10, 60, 35])
  })

  it('spread apart in the same order, and keep their place in the list', () => {
    expect(spreadLabels([50, 49, 90], 18, 0, 100)).toEqual([67, 49, 90])
  })

  it('spread even when they are level', () => {
    const spread = spreadLabels([50, 50, 50, 50], 18, 0, 200).sort((a, b) => a - b)
    for (let i = 1; i < 4; i++) expect(spread[i] - spread[i - 1]).toBeGreaterThanOrEqual(18)
  })

  it('stay inside the chart', () => {
    expect(spreadLabels([99, 98, 97], 18, 0, 100)).toEqual([100, 82, 64])
    expect(spreadLabels([-5, 2], 18, 0, 100)).toEqual([0, 18])
  })
})
