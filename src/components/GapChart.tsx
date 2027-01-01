import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatGap } from '../format'
import { gapScale, spreadLabels } from '../gapScale'
import { gapsByLap, wetLaps, type LapRecord, type RivalRace, type Shower } from '../sim'

/** Each car keeps its colour, whoever else is in the race. */
const LINE_COLORS: Record<string, string> = {
  A: 'text-rival-a',
  B: 'text-rival-b',
  C: 'text-rival-c',
  F: 'text-friend',
}

/** All in pixels. */
const TOP = 24
const BOTTOM = 20
const LEFT = 40
/** Room for a leader line, a name and a gap at the end of each line. */
const LABEL_WIDTH = 92
const LABEL_SPACING = 18
/** Width of "Wet laps", and of "Behind you" which it mustn't run into. */
const WET_LABEL_WIDTH = 50
const SIDE_LABEL_WIDTH = 75
/** Narrower than this, the labels for each side would cover the lines. */
const MIN_SIDE_LABEL_PLOT = 400
/** The least room above or below zero for a label on that side. */
const MIN_SIDE_HEIGHT = 28
/** Lap numbers closer together than this would be hard to read. */
const MIN_LAP_LABEL_GAP = 30

/** From `lg` up, the chart sits above the debrief, whose tire bars it lines up with. */
const DESKTOP = '(min-width: 64rem)'
/** How much wider the debrief is than the chart: the sidebar, less its padding. */
const SIDEBAR_WIDTH = 384
/** Where the tire bars start. They take up half the debrief. */
const BARS_LEFT = 64

interface Size {
  width: number
  height: number
  desktop: boolean
}

interface GapChartProps {
  laps: readonly LapRecord[]
  rivals: readonly RivalRace[]
  shower: Shower | null
}

/** After the finish: the gap to each rival at the end of every lap, with the player as zero. */
export function GapChart({ laps, rivals, shower }: GapChartProps) {
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<Size | null>(null)
  /** The lap being inspected, or null. */
  const [lap, setLap] = useState<number | null>(null)

  useLayoutEffect(() => {
    const element = frame.current
    if (element === null) return
    const measure = () =>
      setSize({
        width: element.clientWidth,
        height: element.clientHeight,
        desktop: window.matchMedia(DESKTOP).matches,
      })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const lines = rivals.map(({ name, laps: theirs }) => ({ name, gaps: gapsByLap(laps, theirs) }))
  const plot = size && plotArea(size)

  const inspectAt = (event: PointerEvent) => {
    if (frame.current === null || plot === null) return
    const x = event.clientX - frame.current.getBoundingClientRect().left
    const nearest = Math.round(((x - plot.left) / (plot.right - plot.left)) * laps.length)
    setLap(Math.min(laps.length, Math.max(1, nearest)))
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const current = lap ?? laps.length
    const target = {
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      Home: 1,
      End: laps.length,
    }[event.key]
    if (event.key === 'Escape') setLap(null)
    if (target === undefined) return
    event.preventDefault()
    setLap(Math.min(laps.length, Math.max(1, target)))
  }

  const shownLap = lap ?? laps.length
  return (
    <section aria-label="Gap chart" className="size-full">
      <div
        ref={frame}
        role="slider"
        tabIndex={0}
        aria-label="Gaps at the end of lap"
        aria-valuemin={1}
        aria-valuemax={laps.length}
        aria-valuenow={shownLap}
        aria-valuetext={`Lap ${shownLap}: ${lines
          .map(({ name, gaps }) => `${name} ${describeGap(gaps[shownLap - 1])}`)
          .join(', ')}`}
        onPointerDown={inspectAt}
        onPointerMove={inspectAt}
        // A finger always leaves on lifting, when the gaps should stay up to be read.
        onPointerLeave={(event) => event.pointerType === 'mouse' && setLap(null)}
        onFocus={(event) => event.target.matches(':focus-visible') && setLap(laps.length)}
        onBlur={() => setLap(null)}
        onKeyDown={onKeyDown}
        className="relative size-full touch-pan-y tabular-nums select-none"
      >
        {size && plot && (
          <>
            <Plot size={size} plot={plot} lines={lines} wet={wetLaps(laps, shower)} lap={lap} />
            {lap !== null && <LapGaps lap={lap} lapCount={laps.length} plot={plot} lines={lines} />}
          </>
        )}
      </div>
      <GapTable lines={lines} lapCount={laps.length} />
    </section>
  )
}

interface Line {
  name: string
  /** Seconds behind this rival at the end of each lap, negative when ahead. */
  gaps: readonly number[]
}

/** The edges of the lines, in pixels. */
interface PlotArea {
  left: number
  right: number
  top: number
  bottom: number
}

function plotArea({ width, height, desktop }: Size): PlotArea {
  const edges = { top: TOP, bottom: height - BOTTOM }
  const barsRight = BARS_LEFT + (width + SIDEBAR_WIDTH) / 2
  // On narrow desktops the bars reach too far right to leave room for the labels.
  if (desktop && barsRight + LABEL_WIDTH <= width) {
    return { ...edges, left: BARS_LEFT, right: barsRight }
  }
  return { ...edges, left: LEFT, right: width - LABEL_WIDTH }
}

interface PlotProps {
  size: Size
  plot: PlotArea
  lines: readonly Line[]
  wet: readonly boolean[]
  /** The lap being inspected, or null. */
  lap: number | null
}

function Plot({ size, plot, lines, wet, lap }: PlotProps) {
  const { left, right, top, bottom } = plot
  const scale = gapScale(lines.flatMap(({ gaps }) => gaps))
  const lapWidth = (right - left) / wet.length
  const x = (lapsDone: number) => left + lapsDone * lapWidth
  const y = (gap: number) => top + ((scale.max - gap) / (scale.max - scale.min)) * (bottom - top)
  const ends = lines.map(({ gaps }) => y(gaps[gaps.length - 1]))
  const labels = spreadLabels(ends, LABEL_SPACING, top, bottom)
  const lapStep = lapWidth * 5 >= MIN_LAP_LABEL_GAP ? 5 : 10
  const wetArea = wet
    .map((isWet, i) => (isWet ? `M${x(i)},${top}H${x(i + 1)}V${bottom}H${x(i)}Z` : ''))
    .join('')
  const sideLabels = right - left >= MIN_SIDE_LABEL_PLOT
  const wetLeft = x(wet.indexOf(true))
  const wetRight = x(wet.lastIndexOf(true) + 1)
  const wetLabelFits =
    sideLabels &&
    wet.includes(true) &&
    wetRight - wetLeft >= WET_LABEL_WIDTH + 10 &&
    (wetLeft + wetRight - WET_LABEL_WIDTH) / 2 >= left + SIDE_LABEL_WIDTH
  const outlined = 'fill-mist stroke-dusk [paint-order:stroke]'

  return (
    <svg aria-hidden="true" width={size.width} height={size.height} className="block text-xs">
      <text x={0} y={12} className="fill-mist">
        {sideLabels ? 'Gap to you, in seconds' : 'Seconds ahead of you (+) or behind you (−)'}
      </text>
      <path d={wetArea} className="fill-water/25" />
      {scale.ticks.map((tick) => (
        <g key={tick}>
          <path d={`M${left},${y(tick)}H${right}`} className="stroke-asphalt" />
          {/* The player's own label takes the place of any too close to it. */}
          {Math.abs(y(tick) - y(0)) >= 14 && (
            <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="fill-mist">
              {tick > 0 ? '+' : '−'}
              {Math.abs(tick)}
            </text>
          )}
        </g>
      ))}
      {wet.map((_, i) => {
        const number = i + 1
        return number % lapStep === 0 ? (
          <text key={i} x={x(number)} y={bottom + 15} textAnchor="middle" className="fill-mist">
            {number === lapStep ? `Lap ${number}` : number}
          </text>
        ) : null
      })}
      <path d={`M${left},${y(0)}H${right}`} strokeWidth={2} className="stroke-marker" />
      <text x={left - 8} y={y(0) + 4} textAnchor="end" className="fill-marker font-semibold">
        You
      </text>
      {lap !== null && <path d={`M${x(lap)},${top}V${bottom}`} className="stroke-chalk" />}
      {lines.map(({ name, gaps }, i) => (
        <g key={name} className={LINE_COLORS[name]}>
          <path
            d={`M${x(0)},${y(0)}${gaps.map((gap, j) => `L${x(j + 1)},${y(gap)}`).join('')}`}
            strokeWidth={2}
            strokeLinejoin="round"
            className="fill-none stroke-current"
          />
          <path d={`M${right + 4},${ends[i]}L${right + 14},${labels[i]}`} className="stroke-current" />
          <circle cx={right} cy={ends[i]} r={5} strokeWidth={2} className="fill-current stroke-dusk" />
          <text x={right + 18} y={labels[i] + 5} className="fill-chalk text-sm">
            <tspan className="font-semibold">{name}</tspan>
            <tspan dx={5}>{formatGap(gaps[gaps.length - 1])}</tspan>
          </text>
        </g>
      ))}
      {sideLabels && y(0) - top >= MIN_SIDE_HEIGHT && (
        <text x={left + 5} y={top + 12} strokeWidth={3} className={outlined}>
          Ahead of you
        </text>
      )}
      {sideLabels && bottom - y(0) >= MIN_SIDE_HEIGHT && (
        <text x={left + 5} y={bottom - 6} strokeWidth={3} className={outlined}>
          Behind you
        </text>
      )}
      {wetLabelFits && (
        <text
          x={(wetLeft + wetRight) / 2}
          y={bottom - 6}
          textAnchor="middle"
          strokeWidth={3}
          className={outlined}
        >
          Wet laps
        </text>
      )}
    </svg>
  )
}

interface LapGapsProps {
  lap: number
  lapCount: number
  plot: PlotArea
  lines: readonly Line[]
}

/** Every gap at the end of one lap, on whichever side of it has room. */
function LapGaps({ lap, lapCount, plot, lines }: LapGapsProps) {
  const x = plot.left + (lap / lapCount) * (plot.right - plot.left)
  const onLeft = lap > lapCount / 2
  const sorted = [...lines].sort((a, b) => b.gaps[lap - 1] - a.gaps[lap - 1])
  return (
    <div
      aria-hidden="true"
      style={{ left: x, top: plot.top }}
      className={`pointer-events-none absolute rounded-sm bg-board px-3 py-2 text-sm ${onLeft ? '-translate-x-full -ml-2' : 'ml-2'}`}
    >
      <p className="text-mist">Lap {lap}</p>
      {sorted.map(({ name, gaps }) => (
        <p key={name} className="flex items-center gap-2">
          <span className={`h-0.5 w-3 bg-current ${LINE_COLORS[name]}`} />
          <span className="font-semibold">{name}</span>
          <span className="ml-auto pl-2">{formatGap(gaps[lap - 1])}</span>
        </p>
      ))}
    </div>
  )
}

/** The same gaps for screen readers. */
function GapTable({ lines, lapCount }: { lines: readonly Line[]; lapCount: number }) {
  return (
    <div className="sr-only">
      <table>
        <caption>Seconds behind each rival at the end of every lap. Negative is ahead.</caption>
        <thead>
          <tr>
            <th scope="col">Lap</th>
            {lines.map(({ name }) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: lapCount }, (_, i) => (
            <tr key={i}>
              <th scope="row">{i + 1}</th>
              {lines.map(({ name, gaps }) => (
                <td key={name}>{formatGap(gaps[i])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function describeGap(gap: number): string {
  const size = Math.abs(gap).toFixed(2)
  if (size === '0.00') return 'level'
  return `${size} seconds ${gap > 0 ? 'ahead' : 'behind'}`
}
