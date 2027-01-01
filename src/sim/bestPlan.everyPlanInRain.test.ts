import { expect, test } from 'vitest'
import { expectBestOfEveryPlan } from './bestPlan.testHelper'
import { DEFAULT_PIT } from './simulation'

const shower = { start: 60, duration: 120, peak: 1 }

test('matches trying every plan in heavy rain, with cheap stops', () => {
  const stops = expectBestOfEveryPlan({ raceLaps: 4, pit: { laneTime: 0.5, exitSpeed: 80 }, maxStops: 3, shower })
  expect(stops).toBeGreaterThan(0)
}, 60_000)

test('matches trying every plan with up to two full stops in heavy rain', () => {
  expectBestOfEveryPlan({ raceLaps: 5, pit: DEFAULT_PIT, maxStops: 2, shower })
}, 60_000)
