import type { SimState, Standing } from '../sim'
import { COMPOUND_NAMES, TireRing } from './compounds'
import { RaceResult } from './RaceResult'

/** Shows a queued stop, the time left in the pit lane, or the race result. Keeps its height when empty. */
interface PitStatusProps {
  state: SimState
  standings: readonly Standing[]
}

export function PitStatus({ state, standings }: PitStatusProps) {
  const { boxRequest, pitTimeLeft, tires, lap } = state
  const inPits = pitTimeLeft > 0
  const compound = inPits ? tires.compound : boxRequest

  return (
    <div className="flex h-9 items-stretch px-5 pt-1 text-lg leading-none sm:px-8">
      <p role="status" className="flex min-w-0 items-stretch">
        {state.finished && <RaceResult laps={state.laps} standings={standings} />}
        {compound && (
          <>
            <strong
              className={`flex items-center rounded-l-sm px-3 font-bold text-board ${inPits ? 'bg-chalk' : 'bg-marker'}`}
            >
              {inPits ? 'IN PIT LANE' : 'BOX BOX'}
            </strong>
            <span className={`flex items-center gap-2 bg-board px-3 ${inPits ? '' : 'rounded-r-sm'}`}>
              <TireRing compound={compound} className="size-4 border-3" />
              {COMPOUND_NAMES[compound]}
              {!inPits && `, end of lap ${lap}`}
            </span>
          </>
        )}
      </p>
      {inPits && (
        <p className="flex items-center rounded-r-sm bg-board pr-3 font-semibold tabular-nums">
          {Math.ceil(pitTimeLeft)} s
        </p>
      )}
    </div>
  )
}
