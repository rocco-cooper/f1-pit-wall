import type { ReactNode } from 'react'
import { describeBest } from '../bestPlanText'
import { formatGap } from '../format'
import type { BestPlan } from '../hooks/useBestPlan'
import {
  biggestSwing,
  stintsOf,
  timeLost,
  totalTime,
  wetLaps,
  type LapRecord,
  type RivalRace,
  type Shower,
  type Standing,
  type TimeLost,
  type TireCompound,
} from '../sim'
import { COMPOUND_NAMES } from './compounds'

const STINT_COLORS: Record<TireCompound, string> = {
  soft: 'bg-soft',
  medium: 'bg-marker',
  hard: 'bg-chalk',
  inter: 'bg-inter',
}

const SEARCH_STATUS = {
  searching: 'Finding the fastest plan…',
  failed: 'Couldn’t work out the fastest plan.',
}

interface DebriefProps {
  laps: readonly LapRecord[]
  standings: readonly Standing[]
  rivals: readonly RivalRace[]
  shower: Shower | null
  /** Seconds a stop takes in the pit lane. */
  laneTime: number
  /** The fastest race possible, or how the search for it is going. */
  best: BestPlan
  /** Whether the best plan knew something about the weather that the player didn't. */
  hindsight: boolean
}

/** After the finish: every car's stints, and where time was lost or gained against each of them. */
export function Debrief({ laps, standings, rivals, shower, laneTime, best, hindsight }: DebriefProps) {
  const wet = wetLaps(laps, shower)
  const lapsOf = (name: string | null) =>
    rivals.find((rival) => rival.name === name)?.laps ?? laps
  const found = typeof best === 'string' ? null : best
  // The search should never be beaten, but if it is, the player's race is the best one known.
  const bestLaps = found && totalTime(laps) < totalTime(found) ? laps : found

  return (
    <section aria-label="Race debrief" className="tabular-nums">
      <table className="w-full text-right">
        <caption className="sr-only">
          Tires used, and seconds lost to the fastest plan and each rival. Negative times were gained.
        </caption>
        <thead className="text-sm text-mist">
          <tr>
            <th className="text-left font-normal">Lost to</th>
            <th className="text-left font-normal max-sm:hidden">Tires</th>
            <th className="pl-2 font-normal">Pit stops</th>
            <th className="pl-2 font-normal">Wet laps</th>
            <th className="pl-2 font-normal">Dry laps</th>
            <th className="pl-2 font-normal">Total</th>
          </tr>
        </thead>
        <Row
          name="Best"
          color="text-fastest"
          laps={bestLaps}
          wet={wet}
          lost={bestLaps && timeLost(laps, bestLaps, wet, laneTime)}
        />
        {standings.map(({ name }) => {
          const theirs = lapsOf(name)
          return (
            <Row
              key={name}
              name={name ?? 'You'}
              color={name === null ? 'font-semibold text-marker' : ''}
              laps={theirs}
              wet={wet}
              lost={name === null ? null : timeLost(laps, theirs, wet, laneTime)}
            />
          )
        })}
      </table>
      {/* Two lines on phones from the start, so that the result doesn't move what's below. */}
      <p aria-live="polite" className="mt-2 max-sm:min-h-[2lh]">
        {typeof best === 'string'
          ? SEARCH_STATUS[best]
          : describeBest(totalTime(laps), totalTime(best), hindsight)}
      </p>
      <Summary laps={laps} standings={standings} lapsOf={lapsOf} laneTime={laneTime} />
    </section>
  )
}

interface RowProps {
  name: string
  color: string
  /** Null while they're not known. */
  laps: readonly LapRecord[] | null
  wet: readonly boolean[]
  /** Time lost to this car, or null without any to show. */
  lost: TimeLost | null
}

/** One car's stints, and the time lost to it. */
function Row({ name, color, laps, wet, lost }: RowProps) {
  return (
    <tbody>
      {/* Phones don't have room for the stints beside the times. */}
      <tr className="sm:hidden">
        <td colSpan={5} className="pt-2">
          <Stints laps={laps} wet={wet} />
        </td>
      </tr>
      <tr className={color}>
        <th scope="row" className="sm:w-16 text-left font-[inherit]">
          {name}
        </th>
        <td className="w-1/2 max-sm:hidden">
          <Stints laps={laps} wet={wet} />
        </td>
        {lost ? (
          <>
            <Time seconds={lost.pits} />
            <Time seconds={lost.wet} />
            <Time seconds={lost.dry} />
            <Time seconds={lost.total} bold />
          </>
        ) : (
          <td colSpan={4} />
        )}
      </tr>
    </tbody>
  )
}

function Time({ seconds, bold = false }: { seconds: number; bold?: boolean }) {
  const text = formatGap(seconds)
  const color = text.startsWith('+') ? 'text-hot' : text.startsWith('−') ? 'text-optimal' : 'text-mist'
  return <td className={`pl-2 ${color} ${bold ? 'font-semibold' : ''}`}>{text}</td>
}

/** One bar per stint, as long as its laps, over the laps that were wet for the player. */
function Stints({ laps, wet }: Pick<RowProps, 'laps' | 'wet'>) {
  const stints = laps === null ? [] : stintsOf(laps)
  return (
    <>
      <div aria-hidden="true" className="relative flex h-7 items-center">
        <div className="absolute inset-0 flex">
          {wet.map((isWet, i) => (
            <span key={i} className={`flex-1 ${isWet ? 'bg-water/50' : ''}`} />
          ))}
        </div>
        {stints.map(({ compound, laps: length }, i) => (
          <span key={i} style={{ width: `${(length / wet.length) * 100}%` }} className="relative px-px">
            <span
              className={`block overflow-hidden rounded-xs text-center text-xs leading-5 font-bold text-board ${STINT_COLORS[compound]}`}
            >
              {COMPOUND_NAMES[compound][0]}
              {length}
            </span>
          </span>
        ))}
      </div>
      <span className="sr-only">
        {stints
          .map(({ compound, laps }) => `${COMPOUND_NAMES[compound]}, ${laps} ${laps === 1 ? 'lap' : 'laps'}`)
          .join('; ')}
      </span>
    </>
  )
}

interface SummaryProps {
  laps: readonly LapRecord[]
  standings: readonly Standing[]
  lapsOf: (name: string | null) => readonly LapRecord[]
  laneTime: number
}

/** The laps that decided the race against the winner, or against second place after a win. */
function Summary({ laps, standings, lapsOf, laneTime }: SummaryProps): ReactNode {
  const won = standings[0].name === null
  const { name } = standings[won ? 1 : 0]
  const swing = biggestSwing(laps, lapsOf(name), laneTime, won ? 'gain' : 'loss')
  if (swing === null) return null
  const { seconds, firstLap, lastLap, tires } = swing
  return (
    <p className="mt-2">
      <span className="font-semibold">
        {won ? `Biggest gain on ${name}` : `Biggest loss to ${name}`}:
      </span>{' '}
      {seconds.toFixed(1)} s on {firstLap === lastLap ? `lap ${firstLap}` : `laps ${firstLap}–${lastLap}`}
      {tires && `, with you on ${describe(tires.mine)} and ${name} on ${describe(tires.theirs)}`}.
    </p>
  )
}

function describe(compound: TireCompound): string {
  return compound === 'inter' ? 'inters' : `${COMPOUND_NAMES[compound].toLowerCase()}s`
}
