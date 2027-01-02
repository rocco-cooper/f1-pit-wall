import type { CornerName } from './cornerNames'
import { fromLatLng, wetnessAt, type LapRecord, type Shower, type SimState, type Track } from './sim'

/** How far either side of a corner it's measured, in metres. */
const REACH = 75

/** One time through a corner. */
export interface CornerPass {
  readonly lap: number
  /** The slowest the car went between two track points, in m/s. Up to 3 km/h above its slowest instant. */
  readonly speed: number
  /** Seconds from `REACH` before the corner to `REACH` after it. */
  readonly seconds: number
  /** Seconds lost to the fastest lap here, negative if gained. Null before there is one. */
  readonly lost: number | null
  /** Whether the track was wet at the corner. */
  readonly wet: boolean
}

export interface CornerSpeed {
  readonly name: string
  /** Oldest first. Includes the current lap once the car is through. */
  readonly passes: readonly CornerPass[]
  /** The fastest lap's pass, or null before there is one. */
  readonly fastest: CornerPass | null
}

type RaceSoFar = Pick<SimState, 'lap' | 'laps' | 'trace' | 'fastestLap'>

/** Works out corner speeds from the times already recorded at each track point. Changes nothing. */
export function cornerSpeeds(
  track: Track,
  corners: readonly CornerName[],
  { lap, laps, trace, fastestLap }: RaceSoFar,
  shower: Shower | null,
): CornerSpeed[] {
  const recorded = [...withStarts(laps), { lap, trace, start: totalOf(laps) }]
  return corners.map((corner) => {
    const { from, at, to } = stretchOf(track, corner)
    const passes = recorded
      .filter(({ trace }) => trace.length > to)
      .map(({ lap, trace, start }) => {
        let longest = 0
        for (let i = from; i < to; i++) longest = Math.max(longest, trace[i + 1] - trace[i])
        return {
          lap,
          speed: track.spacing / longest,
          seconds: trace[to] - trace[from],
          wet: wetnessAt(shower, start + trace[at]) > 0,
        }
      })
    const best = passes.find(({ lap }) => lap === fastestLap?.lap)
    const compared = passes.map((pass) => ({
      ...pass,
      lost: best ? pass.seconds - best.seconds : null,
    }))
    return {
      name: corner.name,
      passes: compared,
      fastest: compared.find(({ lap }) => lap === best?.lap) ?? null,
    }
  })
}

/** How many of the corners the car is through on a lap. Corner speeds only change when this or the laps do. */
export function cornersPassed(
  track: Track,
  corners: readonly CornerName[],
  trace: SimState['trace'],
): number {
  return corners.filter((corner) => trace.length > stretchOf(track, corner).to).length
}

/** Seconds lost at a corner over every pass so far, or null before there's a fastest lap. */
export function totalLost({ passes, fastest }: CornerSpeed): number | null {
  return fastest && passes.reduce((sum, { lost }) => sum + (lost ?? 0), 0)
}

export interface Stretch {
  readonly from: number
  readonly at: number
  readonly to: number
}

/** Kept, because it takes a search of the whole track and is needed every frame. */
const stretches = new WeakMap<CornerName, { track: Track; stretch: Stretch }>()

/** The track points where a corner's measurement starts, where the corner is, and where it ends. */
export function stretchOf(track: Track, corner: CornerName): Stretch {
  const known = stretches.get(corner)
  if (known?.track === track) return known.stretch
  const place = fromLatLng(track, corner.place)
  if (place === null) throw new Error(`${track.name} has no real place for ${corner.name}`)
  const distances = track.points.map(({ x, y }) => Math.hypot(x - place.x, y - place.y))
  const at = distances.indexOf(Math.min(...distances))
  const reach = Math.round(REACH / track.spacing)
  const stretch = {
    from: Math.max(0, at - reach),
    at,
    to: Math.min(track.points.length - 1, at + reach),
  }
  stretches.set(corner, { track, stretch })
  return stretch
}

/** Adds the race time each lap began at. */
function withStarts(laps: readonly LapRecord[]) {
  let start = 0
  return laps.map(({ lap, trace, time }) => {
    const began = start
    start += time
    return { lap, trace, start: began }
  })
}

function totalOf(laps: readonly LapRecord[]): number {
  return laps.reduce((sum, { time }) => sum + time, 0)
}
