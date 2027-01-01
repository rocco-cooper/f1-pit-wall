import { useEffect, useState, type ReactNode } from 'react'
import { linkToRace } from '../raceLink'
import type { CircuitId, Stint } from '../sim'

/** Seconds before the button offers to copy again. */
const MESSAGE_SECONDS = 3

interface RaceLinkProps {
  race: number
  track: CircuitId
  /** Shown before the race number. */
  children?: ReactNode
  /** The tire plan of the best attempt at this race, or null before one is finished. */
  bestPlan: readonly Stint[] | null
}

/**
 * The race number, and a button that copies a link to it. After a finish the link
 * carries the best attempt's plan, so others can race that car; before that, it's the page's
 * address.
 */
export function RaceLink({ race, track, bestPlan, children }: RaceLinkProps) {
  const [result, setResult] = useState<'idle' | 'copied' | 'failed'>('idle')
  const link = () =>
    bestPlan === null
      ? window.location.href
      : linkToRace(window.location.href, race, { track, plan: bestPlan })

  useEffect(() => {
    // A failed copy leaves the link on screen, to be copied by hand.
    if (result !== 'copied') return
    const timer = setTimeout(() => setResult('idle'), MESSAGE_SECONDS * 1000)
    return () => clearTimeout(timer)
  }, [result])

  const copy = async () => {
    try {
      // Missing on pages not served over HTTPS, and the browser can refuse it.
      await navigator.clipboard.writeText(link())
      setResult('copied')
    } catch {
      setResult('failed')
    }
  }

  return (
    <div className="mb-3 tabular-nums">
      {children}
      <span className="text-mist">Race {race} · </span>
      <button
        type="button"
        onClick={copy}
        className="cursor-pointer py-1 underline decoration-edge underline-offset-4 hover:decoration-chalk"
      >
        <span aria-live="polite">
          {result === 'copied'
            ? 'Copied'
            : bestPlan === null
              ? 'Copy link'
              : 'Copy link to race your car'}
        </span>
      </button>
      {result === 'failed' && (
        <label className="mt-1 block text-sm text-mist">
          Copying is blocked, so copy it from here
          <input
            readOnly
            autoFocus
            value={link()}
            onFocus={(event) => event.target.select()}
            className="mt-1 block w-full rounded-sm border border-edge bg-board px-2 py-1 text-base text-chalk"
          />
        </label>
      )}
    </div>
  )
}
