import { buildTrack, resampleLoop, type Track, type TrackDefinition, type Vec2 } from './track'

/** Longitude and latitude in degrees, in the order GeoJSON uses. */
export type LngLat = readonly [lng: number, lat: number]

export interface LatLng {
  readonly lat: number
  readonly lng: number
}

interface GeoTrackDefinition extends Pick<TrackDefinition, 'name' | 'length' | 'wear'> {
  /** The real track as a closed line, in driving order. */
  readonly trace: readonly LngLat[]
  /** Where laps begin. Moved to the nearest point of the line. */
  readonly start: LatLng
}

const EARTH_RADIUS = 6_371_008.8
const METRES_PER_DEGREE = (EARTH_RADIUS * Math.PI) / 180

/** Metres between the points that a trace is smoothed at. */
const SMOOTHING_STEP = 4
/**
 * How far smoothing reaches, in metres: the standard deviation of a Gaussian. Just enough to
 * take out kinks, which would act as corners of a few metres' radius. It moves the line by
 * less than 3 m.
 */
const SMOOTHING_REACH = 8

/** Builds a track from real coordinates, with north up. `toLatLng` leads back to them. */
export function buildGeoTrack({ name, length, trace, start, wear }: GeoTrackDefinition): Track {
  const line = smooth(trace.map((point) => toMetres(start, point)))
  const distances = line.map(({ x, y }) => Math.hypot(x, y))
  const first = distances.indexOf(Math.min(...distances))
  const controlPoints = [...line.slice(first), ...line.slice(0, first)]
  return buildTrack({ name, length, controlPoints, wear, origin: start })
}

/** The real place of a point on a track's map, or null for a track that isn't real. */
export function toLatLng({ geo }: Track, { x, y }: Vec2): LatLng | null {
  if (geo === null) return null
  const { origin, scale } = geo
  return {
    lat: origin.lat - y / scale / METRES_PER_DEGREE,
    lng: origin.lng + x / scale / (METRES_PER_DEGREE * shrinkAt(origin)),
  }
}

/** Where a real place is on a track's map, or null for a track that isn't real. */
export function fromLatLng({ geo }: Track, { lat, lng }: LatLng): Vec2 | null {
  if (geo === null) return null
  const { x, y } = toMetres(geo.origin, [lng, lat])
  return { x: x * geo.scale, y: y * geo.scale }
}

/** Metres east (x) and south (y) of `origin`. Treats the Earth as flat, which a circuit is small enough for. */
function toMetres(origin: LatLng, [lng, lat]: LngLat): Vec2 {
  return {
    x: (lng - origin.lng) * METRES_PER_DEGREE * shrinkAt(origin),
    y: (origin.lat - lat) * METRES_PER_DEGREE,
  }
}

/** How much shorter a degree of longitude is than one of latitude. */
function shrinkAt({ lat }: LatLng): number {
  return Math.cos((lat * Math.PI) / 180)
}

/** Spaces a closed line's points evenly, then averages each with its neighbours. */
function smooth(line: readonly Vec2[]): Vec2[] {
  const { points } = resampleLoop(line, (length) => Math.round(length / SMOOTHING_STEP))
  const reach = Math.ceil((3 * SMOOTHING_REACH) / SMOOTHING_STEP)
  const weights = Array.from({ length: 2 * reach + 1 }, (_, i) =>
    Math.exp(-((((i - reach) * SMOOTHING_STEP) / SMOOTHING_REACH) ** 2) / 2),
  )
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return points.map((_, i) => {
    let x = 0
    let y = 0
    weights.forEach((weight, j) => {
      const point = points[(i + j - reach + points.length) % points.length]
      x += (point.x * weight) / total
      y += (point.y * weight) / total
    })
    return { x, y }
  })
}
