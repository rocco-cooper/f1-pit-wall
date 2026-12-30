import type { LapRecord } from './simulation'
import type { TireCompound } from './tires'

/** Laps driven between two stops. */
export interface Stint {
  readonly compound: TireCompound
  readonly laps: number
}

/** Seconds taken by all the given laps, including stops. */
export function totalTime(laps: readonly LapRecord[]): number {
  return laps.reduce((total, lap) => total + lap.time, 0)
}

/** The race split at each pit stop, in order. */
export function stintsOf(laps: readonly LapRecord[]): Stint[] {
  const stints: Stint[] = []
  for (const { compound, includesStop } of laps) {
    const current = stints.at(-1)
    if (current === undefined || includesStop) stints.push({ compound, laps: 1 })
    else stints[stints.length - 1] = { ...current, laps: current.laps + 1 }
  }
  return stints
}
