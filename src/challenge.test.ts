import { expect, test } from 'vitest'
import { compareTimes } from './challenge'

test('a lower time beats the target, and a higher one misses it', () => {
  expect(compareTimes(1620.623, 1623.837)).toEqual({ result: 'beaten', margin: 3.214 })
  expect(compareTimes(1627.051, 1623.837)).toEqual({ result: 'missed', margin: 3.214 })
})

test('times are compared as shown on screen, to the thousandth', () => {
  expect(compareTimes(1623.8379, 1623.837)).toEqual({ result: 'matched', margin: 0 })
  expect(compareTimes(1623.836, 1623.837)).toEqual({ result: 'beaten', margin: 0.001 })
  // Shown as 1.001, though stored just below it.
  expect(compareTimes(1.001, 1.001)).toEqual({ result: 'matched', margin: 0 })
})
