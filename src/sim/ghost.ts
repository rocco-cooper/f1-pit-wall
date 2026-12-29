import type { Track } from './track'

/** Lap time in seconds on reaching each track point, in order. Starts with 0 at the line. */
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
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (ghost.trace[middle] <= lapTime) low = middle
    else high = middle - 1
  }
  const reachedAt = ghost.trace[low]
  const nextAt = ghost.trace[low + 1] ?? ghost.time
  return (low + (lapTime - reachedAt) / (nextAt - reachedAt)) * track.spacing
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
