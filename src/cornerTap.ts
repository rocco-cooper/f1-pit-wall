import type { CornerName } from './cornerNames'
import { stretchOf } from './cornerSpeeds'
import type { Track, Vec2 } from './sim'

/** How far from a corner a tap still counts, in pixels. About half a fingertip. */
const REACH = 24
/** Corners closer than this can't be told apart by touch, so taps step through them. In pixels. */
const TOGETHER = 12

export interface MapTap {
  /** In metres, like the track's points. */
  readonly point: Vec2
  /** Pixels per metre. */
  readonly scale: number
  /** The corner whose name was tapped, or null if it wasn't on one. */
  readonly name: string | null
}

/** The corner selected after a tap on the map. Unchanged if the tap wasn't near one. */
export function selectionAfterTap(
  track: Track,
  corners: readonly CornerName[],
  selected: string | null,
  { point, scale, name }: MapTap,
): string | null {
  const spots = corners.map((corner) => ({
    name: corner.name,
    place: track.points[stretchOf(track, corner).at],
  }))
  const pixelsBetween = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) * scale
  const nearest = (reach: number) =>
    spots
      .map((spot) => ({ ...spot, away: pixelsBetween(spot.place, point) }))
      .filter(({ away }) => away <= reach)
      .sort((a, b) => a.away - b.away)[0]

  const named = spots.find((spot) => spot.name === name)
  // The selected corner's name shows even without room for it, so it can cover another corner.
  const tapped = named
    ? ((named.name === selected && nearest(TOGETHER)) || named)
    : nearest(REACH)
  if (!tapped) return selected

  const together = spots.filter(({ place }) => pixelsBetween(place, tapped.place) < TOGETHER)
  const current = together.findIndex((spot) => spot.name === selected)
  if (current >= 0) return together[current + 1]?.name ?? null
  return named ? tapped.name : together[0].name
}
