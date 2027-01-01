import { expect, test } from 'vitest'
import { mapLayout } from './mapLayout'
import { circuitById, type Track } from './sim'

const layoutOf = (id: string) => mapLayout(circuitById(id)!.track)
/** Pixels per metre on a map area of a given size. */
const scaleIn = (width: number, height: number, [, , w, h]: readonly number[]) =>
  Math.min(width / w, height / h)

test('draws Madera as before', () => {
  const { size, road, edge } = layoutOf('madera')
  expect(size).toBeCloseTo(1, 2)
  expect(road).toBeCloseTo(34, 1)
  expect(edge).toBeCloseTo(46, 1)
})

test('draws cars as large on every track, however big it is', () => {
  const pixels = (id: string) => {
    const { size, viewBox } = layoutOf(id)
    return size * scaleIn(832, 330, viewBox)
  }
  expect(pixels('spa')).toBeCloseTo(pixels('madera'), 2)
  expect(pixels('monaco')).toBeCloseTo(pixels('madera'), 2)
})

test('keeps the road narrower than the gap to another part of the lap', () => {
  const { points, spacing }: Track = circuitById('monaco')!.track
  const { edge } = layoutOf('monaco')
  const apart = Math.ceil(200 / spacing)
  points.forEach((a, i) => {
    for (let j = i + apart; j < points.length - Math.max(0, apart - i); j++) {
      expect(Math.hypot(a.x - points[j].x, a.y - points[j].y)).toBeGreaterThan(edge)
    }
  })
})
