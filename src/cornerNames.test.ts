import { afterEach, describe, expect, test, vi } from 'vitest'
import { CORNER_NAMES, cornersThatFit, readShowCorners, saveShowCorners } from './cornerNames'
import { mapLayout } from './mapLayout'
import { circuitById, fromLatLng } from './sim'

afterEach(() => vi.unstubAllGlobals())

test('names corners at the real circuits only', () => {
  const names = (id: 'madera' | 'monaco' | 'spa') => CORNER_NAMES[id]?.map(({ name }) => name)
  expect(names('monaco')).toEqual(['Sainte-Dévote', 'Casino', 'Hairpin', 'Rascasse'])
  expect(names('spa')).toEqual([
    'La Source',
    'Eau Rouge',
    'Raidillon',
    'Pouhon',
    'Blanchimont',
  ])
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
  { id: 'monaco', name: 'Casino', distance: 955 },
  { id: 'monaco', name: 'Hairpin', distance: 1310 },
  { id: 'monaco', name: 'Rascasse', distance: 2970 },
  { id: 'spa', name: 'La Source', distance: 240 },
  { id: 'spa', name: 'Eau Rouge', distance: 905 },
  { id: 'spa', name: 'Raidillon', distance: 1000 },
  { id: 'spa', name: 'Pouhon', distance: 3680 },
  { id: 'spa', name: 'Blanchimont', distance: 6070 },
] as const)('$name is about $distance m into the lap', ({ id, name, distance }) => {
  const { track } = circuitById(id)!
  const { x, y } = fromLatLng(track, CORNER_NAMES[id]!.find((c) => c.name === name)!.place)!
  const distances = track.points.map((p) => Math.hypot(p.x - x, p.y - y))
  const index = distances.indexOf(Math.min(...distances))
  expect(Math.abs(index * track.spacing - distance)).toBeLessThan(20)
})

// The map's box in pixels: 320 and 430 wide phones, a tablet, then small and large desktops.
test.each([
  { width: 280, height: 132, missing: ['Raidillon', 'Pouhon'] },
  { width: 390, height: 132, missing: ['Raidillon', 'Pouhon'] },
  { width: 704, height: 200, missing: ['Pouhon'] },
  { width: 576, height: 350, missing: ['Pouhon'] },
  { width: 1400, height: 400, missing: [] },
])('a $width × $height map leaves out $missing', ({ width, height, missing }) => {
  const left = (id: 'monaco' | 'spa') => {
    const [, , across, down] = mapLayout(circuitById(id)!.track).viewBox
    const shown = cornersThatFit(CORNER_NAMES[id]!, Math.min(width / across, height / down))
    return CORNER_NAMES[id]!.filter((corner) => !shown.includes(corner)).map(({ name }) => name)
  }
  expect(left('monaco')).toEqual([])
  expect(left('spa')).toEqual(missing)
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
