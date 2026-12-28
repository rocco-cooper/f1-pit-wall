import { memo } from 'react'
import { pointAt, type Track, type Vec2 } from '../sim'

/** Drawn sizes in metres. Exaggerated, since a true-width track would be a hairline. */
const ROAD_WIDTH = 34
const EDGE_WIDTH = 46
const CAR_RADIUS = 27
const MARGIN = 45

interface TrackViewProps {
  track: Track
  car: Vec2
}

export function TrackView({ track, car }: TrackViewProps) {
  return (
    <svg
      viewBox={viewBoxFor(track)}
      className="size-full"
      role="img"
      aria-label={`Map of ${track.name} showing the car's position`}
    >
      <Circuit track={track} />
      <circle
        cx={car.x}
        cy={car.y}
        r={CAR_RADIUS}
        strokeWidth={10}
        className="fill-marker stroke-board"
      />
    </svg>
  )
}

/** The static part of the map. Memoised so only the car re-renders each frame. */
const Circuit = memo(function Circuit({ track }: { track: Track }) {
  const outline = `M${track.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L')}Z`
  return (
    <g fill="none" strokeLinejoin="round">
      <path d={outline} strokeWidth={EDGE_WIDTH} className="stroke-edge" />
      <path d={outline} strokeWidth={ROAD_WIDTH} className="stroke-asphalt" />
      <StartLine track={track} />
    </g>
  )
})

function StartLine({ track }: { track: Track }) {
  const { x, y } = pointAt(track, 0)
  const ahead = pointAt(track, track.spacing)
  const angle = (Math.atan2(ahead.y - y, ahead.x - x) * 180) / Math.PI
  const reach = EDGE_WIDTH * 0.8
  return (
    <line
      y1={-reach}
      y2={reach}
      strokeWidth={12}
      className="stroke-chalk"
      transform={`translate(${x} ${y}) rotate(${angle})`}
    />
  )
}

function viewBoxFor({ points }: Track): string {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const left = Math.min(...xs) - MARGIN
  const top = Math.min(...ys) - MARGIN
  const width = Math.max(...xs) + MARGIN - left
  const height = Math.max(...ys) + MARGIN - top
  return `${left} ${top} ${width} ${height}`
}
