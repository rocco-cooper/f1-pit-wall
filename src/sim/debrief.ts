import type { LapRecord } from './simulation'
import type { TireCompound } from './tires'
import { wetnessAt, type Shower } from './weather'

/** Seconds lost to another car by cause, negative where gained. The causes add up to the total. */
export interface TimeLost {
  /** Time standing in the pit lane. Slow laps either side of a stop aren't counted here. */
  readonly pits: number
  readonly wet: number
  readonly dry: number
  readonly total: number
}

/** The few laps in a row where one car gained most on another, leaving out pit stops. */
export interface Swing {
  /** Seconds, always positive. */
  readonly seconds: number
  readonly firstLap: number
  readonly lastLap: number
  /** What the two cars were on in the lap that mattered most, if one had the wrong kind of tire. */
  readonly tires: { readonly mine: TireCompound; readonly theirs: TireCompound } | null
}

/** Longest swing to look for, in laps. */
const MAX_SWING_LAPS = 4
/** Swings smaller than this aren't worth a mention. In seconds. */
const MIN_SWING = 0.1

/** For each lap, whether the track was wet when the car started or finished it. */
export function wetLaps(laps: readonly LapRecord[], shower: Shower | null): boolean[] {
  let raceTime = 0
  return laps.map(({ time }) => {
    const wetAtStart = wetnessAt(shower, raceTime) > 0
    raceTime += time
    return wetAtStart || wetnessAt(shower, raceTime) > 0
  })
}

/** Where a finished race was lost or won against another car over the same number of laps. */
export function timeLost(
  mine: readonly LapRecord[],
  theirs: readonly LapRecord[],
  wet: readonly boolean[],
  laneTime: number,
): TimeLost {
  const lost = { pits: 0, wet: 0, dry: 0, total: 0 }
  mine.forEach((lap, i) => {
    const onTrack = trackTime(lap, laneTime) - trackTime(theirs[i], laneTime)
    const total = lap.time - theirs[i].time
    lost[wet[i] ? 'wet' : 'dry'] += onTrack
    lost.pits += total - onTrack
    lost.total += total
  })
  return lost
}

/**
 * Seconds behind another car at the end of each lap, negative when ahead. A stop counts
 * towards the lap after it.
 */
export function gapsByLap(mine: readonly LapRecord[], theirs: readonly LapRecord[]): number[] {
  let gap = 0
  return mine.map(({ time }, i) => (gap += time - theirs[i].time))
}

/** The biggest loss to another car, or the biggest gain on it. Null if there was none. */
export function biggestSwing(
  mine: readonly LapRecord[],
  theirs: readonly LapRecord[],
  laneTime: number,
  kind: 'loss' | 'gain',
): Swing | null {
  const sign = kind === 'loss' ? 1 : -1
  const changes = mine.map(
    (lap, i) => sign * (trackTime(lap, laneTime) - trackTime(theirs[i], laneTime)),
  )
  let best = { seconds: 0, first: 0, last: 0 }
  for (let first = 0; first < changes.length; first++) {
    // Starting any later would make a bigger swing.
    if (changes[first] <= 0) continue
    let seconds = 0
    for (let last = first; last < Math.min(first + MAX_SWING_LAPS, changes.length); last++) {
      seconds += changes[last]
      if (seconds > best.seconds) best = { seconds, first, last }
    }
  }
  if (best.seconds < MIN_SWING) return null

  let key = best.first
  for (let i = best.first; i <= best.last; i++) if (changes[i] > changes[key]) key = i
  const tires = { mine: mine[key].compound, theirs: theirs[key].compound }
  const differentKinds = (tires.mine === 'inter') !== (tires.theirs === 'inter')
  return {
    seconds: best.seconds,
    firstLap: mine[best.first].lap,
    lastLap: mine[best.last].lap,
    tires: differentKinds ? tires : null,
  }
}

/** Lap time without the wait in the pit lane. */
function trackTime({ time, includesStop }: LapRecord, laneTime: number): number {
  return includesStop ? time - laneTime : time
}
