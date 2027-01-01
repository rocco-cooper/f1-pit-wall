import { afterEach, expect, test, vi } from 'vitest'
import { MAP_STYLES, readMapStyle, saveMapStyle } from './mapStyle'

afterEach(() => vi.unstubAllGlobals())

function stubStorage() {
  const items = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  })
  return items
}

test('starts with the plain map, then remembers each style', () => {
  stubStorage()
  expect(readMapStyle()).toBe('night')
  for (const style of MAP_STYLES) {
    saveMapStyle(style)
    expect(readMapStyle()).toBe(style)
  }
})

test('ignores a saved style that does not exist', () => {
  const items = stubStorage()
  saveMapStyle('terrain')
  for (const key of items.keys()) items.set(key, 'toString')
  expect(readMapStyle()).toBe('night')
})

test('works when the browser blocks storage', () => {
  const blocked = () => {
    throw new Error('SecurityError')
  }
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
  expect(() => saveMapStyle('satellite')).not.toThrow()
  expect(readMapStyle()).toBe('night')
})
