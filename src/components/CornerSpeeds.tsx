import { memo, useMemo } from 'react'
import type { CornerName } from '../cornerNames'
import { cornerSpeeds, cornersPassed, totalLost, type CornerPass, type CornerSpeed } from '../cornerSpeeds'
import { formatGap, toKmh } from '../format'
import type { Shower, SimState, Track } from '../sim'

/** The least time that fills a bar, in seconds, so that small losses look small. */
const MIN_SCALE = 0.5

interface Selection {
  /** The name of the corner lit up on the map, or null for none. */
  selected: string | null
  /** Null while there's no map to light up. Must stay the same function, or the panel redraws. */
  onSelect: ((name: string | null) => void) | null
}

interface CornerSpeedsProps extends Selection {
  track: Track
  corners: readonly CornerName[]
  state: SimState
  raceLaps: number
  shower: Shower | null
}

/** How fast the car took each named corner, against its fastest lap. */
export function CornerSpeeds({
  track,
  corners,
  state,
  raceLaps,
  shower,
  selected,
  onSelect,
}: CornerSpeedsProps) {
  const { laps, trace, finished } = state
  const passed = cornersPassed(track, corners, trace)
  const speeds = useMemo(
    () => cornerSpeeds(track, corners, state, shower),
    // The rest of the state changes every frame, but doesn't change the result.
    [track, corners, laps, passed, shower],
  )
  return (
    <Panel
      speeds={speeds}
      raceLaps={raceLaps}
      finished={finished}
      selected={selected}
      onSelect={onSelect}
    />
  )
}

interface PanelProps extends Selection {
  speeds: readonly CornerSpeed[]
  raceLaps: number
  finished: boolean
}

/** Memoised, so it only redraws when the car gets through a corner or one is selected. */
const Panel = memo(function Panel({ speeds, raceLaps, finished, selected, onSelect }: PanelProps) {
  const scale = Math.max(MIN_SCALE, ...speeds.flatMap(({ passes }) => passes.map(({ lost }) => lost ?? 0)))
  return (
    <section aria-label="Corner speeds" className="mb-4">
      <table className="w-full table-fixed text-right tabular-nums">
        <caption className="sr-only">
          Slowest speed in each named corner on the latest lap, and seconds lost there to your fastest lap
        </caption>
        <thead className="text-sm text-mist">
          <tr>
            <th className="pb-1 text-left font-normal">Corner</th>
            <th className="w-11 pb-1 font-normal">km/h</th>
            <th className="w-17 pb-1 font-normal whitespace-nowrap">vs fastest</th>
            <th className="w-13 pb-1 font-normal">Lost</th>
          </tr>
        </thead>
        {speeds.map((corner) => (
          <Corner
            key={corner.name}
            corner={corner}
            scale={scale}
            raceLaps={raceLaps}
            finished={finished}
            selected={corner.name === selected}
            onSelect={onSelect}
          />
        ))}
      </table>
      <p aria-hidden="true" className="flex items-center gap-1.5 text-xs text-mist">
        Time lost each lap
        <span className="ml-2 size-2 bg-mist" /> Dry
        <span className="ml-1 size-2 bg-water" /> Wet
      </p>
    </section>
  )
})

interface CornerProps {
  corner: CornerSpeed
  /** Seconds lost that fill a bar. */
  scale: number
  raceLaps: number
  finished: boolean
  selected: boolean
  onSelect: Selection['onSelect']
}

function Corner({ corner, scale, raceLaps, finished, selected, onSelect }: CornerProps) {
  const { name, passes, fastest } = corner
  const latest = passes.at(-1)
  const total = totalLost(corner)
  return (
    // The button has no handler of its own, because its clicks reach this one.
    <tbody
      // Lets the map scroll to it, clear of the pinned map on phones.
      data-corner={name}
      onClick={onSelect ? () => onSelect(selected ? null : name) : undefined}
      className={`scroll-my-4 max-sm:scroll-mt-38 ${onSelect ? 'group cursor-pointer' : ''}`}
    >
      <tr>
        <th scope="row" className="text-left font-normal whitespace-nowrap">
          {onSelect ? (
            <button
              type="button"
              aria-pressed={selected}
              title={selected ? 'Clear from the map' : 'Show on the map'}
              className={`cursor-pointer rounded-sm ${
                selected
                  ? '-mx-1 bg-chalk px-1 text-board'
                  : 'underline decoration-edge underline-offset-2 group-hover:decoration-chalk'
              }`}
            >
              {name}
            </button>
          ) : (
            name
          )}
        </th>
        <td className="font-semibold">{latest ? toKmh(latest.speed) : '-'}</td>
        <Comparison pass={latest} fastest={fastest} />
      </tr>
      <tr>
        <td colSpan={4} className="pb-2">
          <div className="flex items-end gap-2 text-sm leading-5 whitespace-nowrap text-mist">
            <p className="w-10 text-left">{latest && `Lap ${latest.lap}`}</p>
            <div aria-hidden="true" className="flex h-5 flex-1 items-end gap-px border-b border-edge/50">
              {Array.from({ length: raceLaps }, (_, i) => (
                <Bar key={i} pass={passes[i]} isFastest={fastest?.lap === i + 1} scale={scale} />
              ))}
            </div>
            <p className="w-25">
              {total === null ? '-' : `${formatGap(total)} s ${finished ? 'in all' : 'so far'}`}
            </p>
          </div>
        </td>
      </tr>
    </tbody>
  )
}

/** The last two cells of a corner's row. */
function Comparison({ pass, fastest }: { pass: CornerPass | undefined; fastest: CornerPass | null }) {
  if (!pass || !fastest || pass.lost === null) {
    return (
      <>
        <td>-</td>
        <td>-</td>
      </>
    )
  }
  if (pass.lap === fastest.lap) {
    return (
      <td colSpan={2} className="whitespace-nowrap text-fastest">
        Fastest lap
      </td>
    )
  }
  // From the rounded speeds, so that it agrees with the ones shown.
  const faster = toKmh(pass.speed) - toKmh(fastest.speed)
  const lost = formatGap(pass.lost)
  return (
    <>
      <td className={`${faster < 0 ? 'text-hot' : faster > 0 ? 'text-optimal' : 'text-mist'}`}>
        {faster === 0 ? '0' : `${faster > 0 ? '+' : '−'}${Math.abs(faster)}`}
      </td>
      <td
        className={`${lost.startsWith('+') ? 'text-hot' : lost.startsWith('−') ? 'text-optimal' : 'text-mist'}`}
      >
        {lost}
      </td>
    </>
  )
}

interface BarProps {
  /** Undefined for a lap that hasn't got there yet. */
  pass: CornerPass | undefined
  isFastest: boolean
  scale: number
}

/** Time lost on one lap. Just a line where none was. */
function Bar({ pass, isFastest, scale }: BarProps) {
  if (!pass || pass.lost === null) return <span className="flex-1" />
  const color = isFastest
    ? 'bg-fastest'
    : pass.lost < 0
      ? 'bg-optimal'
      : pass.wet
        ? 'bg-water'
        : 'bg-mist'
  return (
    <span
      className={`min-h-0.5 flex-1 ${color}`}
      style={{ height: `${(Math.max(0, pass.lost) / scale) * 100}%` }}
    />
  )
}
