import { memo } from 'react'
import { formatLapTime } from '../format'
import type { LapRecord } from '../sim'
import { COMPOUND_NAMES, TireRing } from './compounds'

interface LapHistoryProps {
  laps: readonly LapRecord[]
  /** Number of the fastest lap, or null before there is one. */
  fastestLap: number | null
}

/** Completed laps, newest first. Memoised because `laps` only changes once a lap. */
export const LapHistory = memo(function LapHistory({ laps, fastestLap }: LapHistoryProps) {
  if (laps.length === 0) {
    return <p className="text-mist">Lap times appear here after the first lap.</p>
  }

  return (
    <table className="w-full text-left tabular-nums">
      <caption className="sr-only">Completed laps, newest first</caption>
      <thead className="text-mist">
        <tr>
          <th className="pr-3 pb-1 font-normal">Lap</th>
          <th className="pb-1 font-normal">Time</th>
          <th className="pb-1 font-normal">Tires</th>
          <th className="pb-1 text-right font-normal">Wear</th>
        </tr>
      </thead>
      <tbody>
        {laps.toReversed().map((lap) => (
          <tr key={lap.lap}>
            <td className="py-0.5">{lap.lap}</td>
            <td className="py-0.5">
              <span className={lap.lap === fastestLap ? 'font-semibold text-fastest' : ''}>
                {formatLapTime(lap.time)}
              </span>
              {lap.lap === fastestLap && <span className="ml-2 text-sm text-fastest">Fastest</span>}
              {lap.includesStop && <span className="ml-2 text-sm text-marker">Pit stop</span>}
            </td>
            <td className="py-0.5">
              <span className="flex items-center gap-2">
                <TireRing compound={lap.compound} className="size-3.5 border-3" />
                {COMPOUND_NAMES[lap.compound]}
              </span>
            </td>
            <td className="py-0.5 text-right">{Math.round(lap.wear * 100)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
})
