import { expect, test } from 'vitest'
import { expectBestOfEveryPlan } from './bestPlan.testHelper'
import { DEFAULT_PIT } from './simulation'

test('matches trying every plan in a dry race', () => {
  const stops = expectBestOfEveryPlan({ raceLaps: 4, pit: { laneTime: 0.5, exitSpeed: 80 }, maxStops: 3, shower: null })
  expect(stops).toBeGreaterThan(0)
}, 60_000)

test('matches trying every plan in light rain', () => {
  const shower = { start: 60, duration: 200, peak: 0.5 }
  expectBestOfEveryPlan({ raceLaps: 4, pit: { ...DEFAULT_PIT, laneTime: 5 }, maxStops: 3, shower })
}, 60_000)
