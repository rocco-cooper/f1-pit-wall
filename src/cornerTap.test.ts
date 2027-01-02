import { describe, expect, test } from 'vitest'
import { CORNER_NAMES } from './cornerNames'
import { stretchOf } from './cornerSpeeds'
import { selectionAfterTap } from './cornerTap'
import { mapLayout } from './mapLayout'
import { circuitById } from './sim'

/** Taps a map of a given size in pixels. */
function mapOf(id: 'monaco' | 'spa', width: number, height: number) {
  const { track } = circuitById(id)!
  const corners = CORNER_NAMES[id]!
  const [, , across, down] = mapLayout(track).viewBox
  const scale = Math.min(width / across, height / down)
  const tap = (
    selected: string | null,
    at: string,
    { right = 0, down = 0, onName = null as string | null } = {},
  ) => {
    const { x, y } = track.points[stretchOf(track, corners.find(({ name }) => name === at)!).at]
    const point = { x: x + right / scale, y: y + down / scale }
    return selectionAfterTap(track, corners, selected, { point, scale, name: onName })
  }
  return { corners, tap }
}

// The same maps as in cornerNames.test.ts. Eau Rouge and Raidillon are 5, 5, 8, 14 and 16 pixels apart.
describe.each([
  { width: 280, height: 132, together: true },
  { width: 390, height: 132, together: true },
  { width: 704, height: 200, together: true },
  { width: 576, height: 350, together: false },
  { width: 1400, height: 400, together: false },
])('on a $width × $height map', ({ width, height, together }) => {
  const monaco = mapOf('monaco', width, height)
  const spa = mapOf('spa', width, height)

  test('a tap selects its corner, and another clears it', () => {
    for (const { corners, tap } of [monaco, spa]) {
      for (const { name } of corners) {
        if (together && (name === 'Eau Rouge' || name === 'Raidillon')) continue
        expect(tap(null, name), name).toBe(name)
        expect(tap('another', name), name).toBe(name)
        expect(tap(name, name), name).toBeNull()
      }
    }
  })

  test.runIf(together)('taps step through Eau Rouge and Raidillon', () => {
    for (const at of ['Eau Rouge', 'Raidillon']) {
      expect(spa.tap(null, at)).toBe('Eau Rouge')
      expect(spa.tap('Eau Rouge', at)).toBe('Raidillon')
      expect(spa.tap('Raidillon', at)).toBeNull()
    }
  })

  test('a tap on a name selects that corner', () => {
    for (const { corners, tap } of [monaco, spa]) {
      for (const { name } of corners) expect(tap(null, name, { right: 30, onName: name })).toBe(name)
    }
  })
})

test('a tap counts from 24 pixels away', () => {
  const { tap } = mapOf('monaco', 1400, 400)
  expect(tap(null, 'Rascasse', { right: 23 })).toBe('Rascasse')
  expect(tap(null, 'Rascasse', { down: -23 })).toBe('Rascasse')
  expect(tap(null, 'Rascasse', { right: 25 })).toBeNull()
})

test('a tap away from every corner keeps the selection', () => {
  const { tap } = mapOf('monaco', 1400, 400)
  expect(tap('Casino', 'Rascasse', { right: 40 })).toBe('Casino')
})

describe('the name of the selected corner', () => {
  test('clears it', () => {
    const { tap } = mapOf('monaco', 1400, 400)
    expect(tap('Rascasse', 'Rascasse', { right: 40, onName: 'Rascasse' })).toBeNull()
  })

  test('steps on from Eau Rouge to Raidillon on phones', () => {
    const { tap } = mapOf('spa', 390, 132)
    expect(tap('Eau Rouge', 'Eau Rouge', { right: 40, onName: 'Eau Rouge' })).toBe('Raidillon')
  })

  // On phones it's shown without room for it, so it can sit on top of another corner.
  test("doesn't block a corner under it", () => {
    const { tap } = mapOf('spa', 390, 132)
    expect(tap('Pouhon', 'Blanchimont', { onName: 'Pouhon' })).toBe('Blanchimont')
  })
})
