import type { Track } from './sim'

/** Sizes in metres on a track as big as Madera Strip. Exaggerated, since a true-width road would be a hairline. */
const ROAD_WIDTH = 34
const EDGE_WIDTH = 46
const MARGIN = 45
/** About the size of Madera Strip, in metres. */
const USUAL_WIDTH = 1600
const USUAL_HEIGHT = 930

/** Parts of the lap less than this far apart along it are one piece of road. In metres. */
const SAME_ROAD = 200
/** The most of the gap between two parts of the lap that the road may fill. */
const MAX_GAP_FILLED = 0.8

export interface MapLayout {
  /** Left, top, width and height, in metres. */
  readonly viewBox: readonly [number, number, number, number]
  /** What to multiply drawn sizes by, so that they look the same on a track of any size. */
  readonly size: number
  /** Width of the asphalt, in metres. */
  readonly road: number
  /** Width of the road with its edges, in metres. */
  readonly edge: number
}

export function mapLayout(track: Track): MapLayout {
  const xs = track.points.map(({ x }) => x)
  const ys = track.points.map(({ y }) => y)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  const width = Math.max(...xs) - left
  const height = Math.max(...ys) - top
  const size = Math.max(width / USUAL_WIDTH, height / USUAL_HEIGHT)
  const margin = MARGIN * size
  const edge = Math.min(EDGE_WIDTH * size, closestParts(track) * MAX_GAP_FILLED)
  return {
    viewBox: [left - margin, top - margin, width + 2 * margin, height + 2 * margin],
    size,
    road: (edge * ROAD_WIDTH) / EDGE_WIDTH,
    edge,
  }
}

/** Metres between the two closest parts of the lap, such as the two sides of a hairpin. */
function closestParts({ points, spacing }: Track): number {
  const apart = Math.ceil(SAME_ROAD / spacing)
  let closest = Infinity
  points.forEach((a, i) => {
    for (let j = i + apart; j < points.length - Math.max(0, apart - i); j++) {
      closest = Math.min(closest, Math.hypot(a.x - points[j].x, a.y - points[j].y))
    }
  })
  return closest
}
