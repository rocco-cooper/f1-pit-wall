import { describe, expect, it, test } from 'vitest'
import { imageArea, MAP_IMAGES } from './mapImages'
import { mapLayout } from './mapLayout'
import { circuitById, CIRCUITS, MADERA, toLatLng, type LatLng } from './sim'

const FILES = Object.keys(import.meta.glob('./maps/**'))
/** The images as data URLs. */
const CONTENTS = import.meta.glob<string>('./maps/*.webp', {
  query: '?inline',
  import: 'default',
  eager: true,
})
const MAX_BYTES = 600_000

/** Web Mercator, with the radius of the Earth as 1. */
const mercator = ({ lat, lng }: LatLng) => ({
  x: (lng * Math.PI) / 180,
  y: -Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
})

test('real tracks have both images, and Madera has none', () => {
  for (const { id, track } of CIRCUITS) {
    expect(Object.keys(MAP_IMAGES[id] ?? {})).toEqual(track.geo ? ['satellite', 'terrain'] : [])
  }
  expect(imageArea(MADERA.track, MAP_IMAGES.monaco!.satellite)).toBeNull()
})

test('only small WebP images are kept, without the originals', () => {
  expect(FILES.sort()).toEqual([
    './maps/CREDITS.md',
    './maps/monaco-satellite.webp',
    './maps/monaco-terrain.webp',
    './maps/spa-satellite.webp',
    './maps/spa-terrain.webp',
  ])
  for (const url of Object.values(CONTENTS)) {
    expect(url).toMatch(/^data:image\/webp;base64,/)
    expect((url.length * 3) / 4).toBeLessThan(MAX_BYTES)
  }
})

const IMAGES = Object.entries(MAP_IMAGES).flatMap(([id, styles]) =>
  Object.entries(styles).map(([style, image]) => ({ name: `${id} ${style}`, id, image })),
)

describe.each(IMAGES)('$name', ({ id, image }) => {
  const { track } = circuitById(id)!
  const area = imageArea(track, image)!

  it('covers the whole map', () => {
    const [left, top, width, height] = mapLayout(track).viewBox
    expect(area.x).toBeLessThan(left)
    expect(area.y).toBeLessThan(top)
    expect(area.x + area.width).toBeGreaterThan(left + width)
    expect(area.y + area.height).toBeGreaterThan(top + height)
  })

  it('shows each part of the track where it really is, to within 0.2 m', () => {
    const from = mercator(image.northWest)
    const to = mercator(image.southEast)
    for (const point of track.points) {
      const place = mercator(toLatLng(track, point)!)
      const x = area.x + ((place.x - from.x) / (to.x - from.x)) * area.width
      const y = area.y + ((place.y - from.y) / (to.y - from.y)) * area.height
      expect(Math.hypot(x - point.x, y - point.y)).toBeLessThan(0.2)
    }
  })

  it('is credited', () => {
    expect(image.source.text).toMatch(/^© (IGN|SPW), /)
    expect(image.license.text).toMatch(/^(Licence Ouverte 2\.0|CC BY 4\.0)$/)
    for (const { href } of [image.source, image.license]) expect(href).toMatch(/^https:/)
  })
})
