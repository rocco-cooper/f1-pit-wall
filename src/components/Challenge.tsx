import { compareTimes } from '../challenge'
import { formatLapTime } from '../format'

const OUTCOMES = { beaten: 'beaten by', missed: 'missed by', matched: 'matched' }

interface ChallengeProps {
  /** The time to beat, in seconds. */
  target: number
  /** This attempt's total in seconds, or null until it's finished. */
  time: number | null
}

/** The time that came with the link, and how this attempt did against it. */
export function Challenge({ target, time }: ChallengeProps) {
  const comparison = time === null ? null : compareTimes(time, target)
  return (
    <p className="mt-2 tabular-nums" aria-live="polite">
      <span className="font-semibold">{formatLapTime(target)}</span>{' '}
      {comparison === null ? (
        <span className="text-mist">to beat</span>
      ) : (
        <span className={comparison.result === 'beaten' ? 'text-optimal' : ''}>
          {OUTCOMES[comparison.result]}
          {comparison.result !== 'matched' && ` ${comparison.margin.toFixed(3)}`}
        </span>
      )}
    </p>
  )
}
