import { afterEach, describe, expect, test, vi } from 'vitest'
import { CORNER_NAMES, readShowCorners, saveShowCorners } from './cornerNames'
import { circuitById, fromLatLng } from './sim'

afterEach(() => vi.unstubAllGlobals())

test('names corners at the real circuits only', () => {
  const names = (id: 'madera' | 'monaco' | 'spa') => CORNER_NAMES[id]?.map(({ name }) => name)
  expect(names('monaco')).toEqual(['Sainte-Dévote'])
  expect(names('spa')).toEqual(['La Source', 'Eau Rouge'])
  expect(names('madera')).toBeUndefined()
})

describe.each(['monaco', 'spa'] as const)('%s', (id) => {
  const { track } = circuitById(id)!
  const corners = CORNER_NAMES[id]!.map(({ name, place }) => {
    const { x, y } = fromLatLng(track, place)!
    const distances = track.points.map((p) => Math.hypot(p.x - x, p.y - y))
    const away = Math.min(...distances)
    return { name, away, index: distances.indexOf(away) }
  })

  test('has each name on the track, at a bend', () => {
    for (const { name, away, index } of corners) {
      expect(away, name).toBeLessThan(6)
      // Within 15 m, somewhere is tighter than a radius of 120 m.
      const reach = Math.round(15 / track.spacing)
      const nearby = track.curvature.slice(index - reach, index + reach + 1)
      expect(1 / Math.max(...nearby), name).toBeLessThan(120)
    }
  })

  test('has its names in driving order', () => {
    const order = corners.map(({ index }) => index)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })
})

// Measured along the lap, so that a name can't end up on another corner.
test.each([
  { id: 'monaco', name: 'Sainte-Dévote', distance: 250 },
  { id: 'spa', name: 'La Source', distance: 240 },
  { id: 'spa', name: 'Eau Rouge', distance: 905 },
] as const)('$name is about $distance m into the lap', ({ id, name, distance }) => {
  const { track } = circuitById(id)!
  const { x, y } = fromLatLng(track, CORNER_NAMES[id]!.find((c) => c.name === name)!.place)!
  const distances = track.points.map((p) => Math.hypot(p.x - x, p.y - y))
  const index = distances.indexOf(Math.min(...distances))
  expect(Math.abs(index * track.spacing - distance)).toBeLessThan(20)
})

test('names start on, then the choice is remembered', () => {
  const items = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  })
  expect(readShowCorners()).toBe(true)
  saveShowCorners(false)
  expect(readShowCorners()).toBe(false)
  saveShowCorners(true)
  expect(readShowCorners()).toBe(true)
})

test('works when the browser blocks storage', () => {
  const blocked = () => {
    throw new Error('SecurityError')
  }
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
  expect(() => saveShowCorners(false)).not.toThrow()
  expect(readShowCorners()).toBe(true)
})
