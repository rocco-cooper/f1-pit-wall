import { formatLapTime } from '../format'
import { stintsOf, totalTime, type LapRecord } from '../sim'
import { COMPOUND_NAMES } from './compounds'

/** Position, total time and strategy of a finished race, on one line. */
interface RaceResultProps {
  laps: readonly LapRecord[]
  position: number
}

export function RaceResult({ laps, position }: RaceResultProps) {
  const stints = stintsOf(laps)
  const stops = stints.length - 1
  return (
    <>
      <strong className="flex items-center rounded-l-sm bg-chalk px-2 font-bold sm:px-3 text-board">
        {/* Phones only have room for the position. */}
        <span className="max-sm:sr-only">Finished&nbsp;</span>P{position}
      </strong>
      <span className="flex min-w-0 items-center gap-2 rounded-r-sm bg-board px-2 tabular-nums sm:gap-3 sm:px-3">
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
