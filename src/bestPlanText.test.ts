import { expect, test } from 'vitest'
import { describeBest } from './bestPlanText'

test('says how far off the fastest plan a race was', () => {
  expect(describeBest(1559.287, 1519.571, false)).toBe(
    'Fastest plan: 25:19.571. You were 39.72 s off.',
  )
})

test('admits to hindsight when rain was forecast', () => {
  expect(describeBest(1559.287, 1519.571, true)).toBe(
    'Fastest plan, with hindsight: 25:19.571. You were 39.72 s off.',
  )
})

test('never claims a gap of 0.00 s', () => {
  const drove = 'You drove the fastest plan: 24:49.117.'
  expect(describeBest(1489.117, 1489.117, false)).toBe(drove)
  expect(describeBest(1489.1174, 1489.117, true)).toBe(drove)
})

test('a race faster than the search counts as the fastest', () => {
  expect(describeBest(1489.117, 1490, false)).toBe('You drove the fastest plan: 24:49.117.')
})
