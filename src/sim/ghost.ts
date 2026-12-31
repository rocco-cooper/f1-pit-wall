import type { Track } from './track'

/**
 * Lap time in seconds on reaching each track point, in order. Starts at the line with
 * 0, or with the time of leaving the pits if the lap began with a stop.
 */
export type LapTrace = readonly number[]

/** A completed lap that can be replayed. */
export interface GhostLap {
  readonly lap: number
  /** Seconds */
  readonly time: number
  readonly trace: LapTrace
}

export const NEW_TRACE: LapTrace = [0]

/** Adds every track point reached while driving from `from` to `to`. */
export function extendTrace(
  trace: LapTrace,
  track: Track,
  from: { readonly distance: number; readonly lapTime: number },
  to: { readonly distance: number; readonly lapTime: number },
): LapTrace {
  const reached: number[] = []
  for (let i = trace.length; i < track.points.length && i * track.spacing <= to.distance; i++) {
    const share = (i * track.spacing - from.distance) / (to.distance - from.distance)
    reached.push(from.lapTime + (to.lapTime - from.lapTime) * share)
  }
  return reached.length === 0 ? trace : [...trace, ...reached]
}

/** Where the ghost is, in metres past the line. Once finished, it waits on the line. */
export function ghostDistance(ghost: GhostLap, track: Track, lapTime: number): number {
  if (lapTime >= ghost.time) return 0
  // Find the last point the ghost has reached.
  let low = 0
  let high = ghost.trace.length - 1
  if (lapTime <= ghost.trace[0]) return 0
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (ghost.trace[middle] <= lapTime) low = middle
    else high = middle - 1
  }
  const reachedAt = ghost.trace[low]
  const nextAt = ghost.trace[low + 1] ?? ghost.time
  // Lap 1 starts from rest, so distance first grows with the square of time. Later
  // in the lap, neighbouring times are so close that both powers give the same result.
  const power = ghost.lap === 1 ? 2 : 1
  const share = (lapTime ** power - reachedAt ** power) / (nextAt ** power - reachedAt ** power)
  return (low + share) * track.spacing
}

/** Seconds behind the ghost at the same place on track. Negative when ahead. */
export function gapToGhost(
  ghost: GhostLap,
  track: Track,
  distance: number,
  lapTime: number,
): number {
  const position = distance / track.spacing
  const index = Math.min(Math.floor(position), ghost.trace.length - 1)
  const reachedAt = ghost.trace[index]
  const nextAt = ghost.trace[index + 1] ?? ghost.time
  return lapTime - (reachedAt + (nextAt - reachedAt) * (position - index))
}
