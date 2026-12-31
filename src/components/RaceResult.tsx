import { formatLapTime } from '../format'
import { stintsOf, totalTime, type LapRecord, type Standing } from '../sim'
import { COMPOUND_NAMES } from './compounds'

/** Position, margin, total time and strategy of a finished race, on one line. */
interface RaceResultProps {
  laps: readonly LapRecord[]
  standings: readonly Standing[]
}

export function RaceResult({ laps, standings }: RaceResultProps) {
  const position = standings.findIndex(({ name }) => name === null) + 1
  const stints = stintsOf(laps)
  const stops = stints.length - 1
  return (
    <>
      <strong className="flex items-center rounded-l-sm bg-chalk px-2 font-bold sm:px-3 text-board">
        <span className="sr-only">Finished&nbsp;</span>P{position}
      </strong>
      <span className="flex min-w-0 items-center gap-2 rounded-r-sm bg-board px-2 tabular-nums sm:gap-3 sm:px-3">
        {/* Phones don't have room for the margin; it's in the standings. */}
        <span className="shrink-0 max-sm:sr-only">{describeMargin(standings, position)}</span>
        <span className="font-semibold">{formatLapTime(totalTime(laps))}</span>
        <span aria-hidden="true" className="truncate leading-normal max-sm:text-base">
          {stints.map(({ compound, laps }) => COMPOUND_NAMES[compound][0] + laps).join(' → ')}
        </span>
        <span className="sr-only">
          {stints.map(({ compound, laps }) => `${COMPOUND_NAMES[compound]}, ${laps} ${laps === 1 ? 'lap' : 'laps'}`).join('; ')}
        </span>
        <span className="shrink-0 text-mist max-sm:sr-only">
          {stops === 0 ? 'No stops' : stops === 1 ? '1 stop' : `${stops} stops`}
        </span>
      </span>
    </>
  )
}

/** By how much the race was won, or how far off the winner the car was. */
function describeMargin(standings: readonly Standing[], position: number): string {
  if (position > 1) return `${standings[position - 1].gap.toFixed(2)} off the win`
  const margin = standings[1].gap
  return margin === 0 ? 'dead heat' : `by ${margin.toFixed(2)}`
}
