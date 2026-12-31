import { ghostDistance, type LapTrace } from './ghost'
import { totalTime } from './result'
import type { LapRecord, SimState } from './simulation'
import type { TireCompound } from './tires'
import type { Track } from './track'

/** A rival's whole race, driven in advance. */
export interface RivalRace {
  readonly name: string
  readonly laps: readonly LapRecord[]
}

export interface Standing {
  /** Null for the player. */
  readonly name: string | null
  /** Seconds behind the leader, rounded to hundredths. */
  readonly gap: number
  readonly compound: TireCompound
  readonly inPits: boolean
}

/**
 * How far a car has come, in track points since the start of the race.
 *
 * Every lap begins with one extra unit for the pit lane, which cars that don't
 * stop cross in no time. Cars waiting on the line can then be told apart, and
 * the time between any two cars never jumps when one leaves the pits.
 */
type Progress = number

/** A lap, or as much of it as has been driven. */
interface DrivenLap {
  readonly trace: LapTrace
  /** Seconds, at `end`. */
  readonly time: number
  /** Where the recording stops, in track points past the line. */
  readonly end: number
}

interface Car extends Omit<Standing, 'gap'> {
  readonly progress: Progress
  /** Race time on reaching `progress`, in seconds. */
  readonly clock: number
  readonly laps: readonly DrivenLap[]
}

/** Every car in race order. Once the player has finished, this is the final result. */
export function standingsAt(
  track: Track,
  state: SimState,
  rivals: readonly RivalRace[],
): Standing[] {
  const time = state.finished ? Infinity : state.raceTime
  // The player comes first, so they are listed first among cars that are level.
  const cars = [playerCar(track, state), ...rivals.map((rival) => rivalCar(track, rival, time))]
  const leader = cars.reduce((best, car) =>
    car.progress > best.progress || (car.progress === best.progress && car.clock < best.clock)
      ? car
      : best,
  )
  return cars
    .map(({ name, compound, inPits, clock, progress }) => {
      const behind = clock - timeAt(track, leader.laps, progress)
      // Adding 0 turns -0 into 0.
      return { name, compound, inPits, gap: Math.round(behind * 100) / 100 + 0 }
    })
    .sort((a, b) => a.gap - b.gap)
}

/** Metres past the line. A rival that has finished waits on it. */
export function rivalDistance(track: Track, rival: RivalRace, raceTime: number): number {
  const { lap, lapTime } = lapAt(rival.laps, raceTime)
  return lap === undefined ? 0 : ghostDistance(lap, track, lapTime)
}

function playerCar(track: Track, state: SimState): Car {
  const { laps, trace, lapTime, distance, tires, pitTimeLeft, finished } = state
  const end = distance / track.spacing
  const driven = laps.map((lap) => completeLap(track, lap))
  if (!finished) driven.push({ trace, time: lapTime, end })
  const inPits = pitTimeLeft > 0
  const intoLap = finished ? 0 : inPits ? lapTime / trace[0] : 1 + end
  return {
    name: null,
    compound: tires.compound,
    inPits,
    progress: laps.length * lapUnits(track) + intoLap,
    clock: totalTime(laps) + (finished ? 0 : lapTime),
    laps: driven,
  }
}

function rivalCar(track: Track, { name, laps }: RivalRace, raceTime: number): Car {
  const { index, lap, lapTime } = lapAt(laps, raceTime)
  const inPits = lap !== undefined && lapTime < lap.trace[0]
  let intoLap = 0
  if (lap !== undefined) {
    intoLap = inPits
      ? lapTime / lap.trace[0]
      : 1 + ghostDistance(lap, track, lapTime) / track.spacing
  }
  return {
    name,
    compound: (lap ?? laps[laps.length - 1]).compound,
    inPits,
    progress: index * lapUnits(track) + intoLap,
    clock: Math.min(raceTime, totalTime(laps)),
    laps: laps.map((lap) => completeLap(track, lap)),
  }
}

function lapUnits(track: Track): number {
  return track.points.length + 1
}

function completeLap(track: Track, { trace, time }: LapRecord): DrivenLap {
  return { trace, time, end: track.points.length }
}

/** The lap being driven at a race time. There is none after the finish. */
function lapAt(laps: readonly LapRecord[], raceTime: number) {
  let lapTime = raceTime
  let index = 0
  while (index < laps.length && lapTime >= laps[index].time) lapTime -= laps[index++].time
  return { index, lap: laps.at(index) as LapRecord | undefined, lapTime }
}

/** Race time at which a car reached `progress`, which it must have done already. */
function timeAt(track: Track, laps: readonly DrivenLap[], progress: Progress): number {
  const index = Math.floor(progress / lapUnits(track))
  let start = 0
  for (const { time } of laps.slice(0, index)) start += time
  if (index >= laps.length) return start

  const { trace, time, end } = laps[index]
  const intoLap = progress - index * lapUnits(track)
  if (intoLap < 1) return start + intoLap * trace[0]
  const position = intoLap - 1
  const point = Math.min(Math.floor(position), trace.length - 1)
  const nextPoint = Math.min(point + 1, end)
  const nextAt = trace[point + 1] ?? time
  const share = nextPoint > point ? (position - point) / (nextPoint - point) : 0
  // The reverse of `ghostDistance`, with the same rule for the standing start.
  const power = index === 0 ? 2 : 1
  const reachedAt = trace[point] ** power
  return start + (reachedAt + (nextAt ** power - reachedAt) * share) ** (1 / power)
}
