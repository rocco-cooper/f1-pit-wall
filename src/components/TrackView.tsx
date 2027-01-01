import { memo } from 'react'
import { pointAt, type Track, type Vec2 } from '../sim'

/** Drawn sizes in metres. Exaggerated, since a true-width track would be a hairline. */
const ROAD_WIDTH = 34
const EDGE_WIDTH = 46
const CAR_RADIUS = 27
const RIVAL_RADIUS = 21
const MARGIN = 45

interface TrackViewProps {
  track: Track
  car: Vec2
  /** The fastest lap being replayed, or null before there is one. */
  ghost: Vec2 | null
  /** A friend's car has its own colour. */
  rivals: readonly { name: string; point: Vec2; isFriend: boolean }[]
  /** A stop is queued for the end of this lap. */
  boxing: boolean
  inPits: boolean
  /** Track wetness from 0 to 1. */
  wetness: number
}

export function TrackView({ track, car, ghost, rivals, boxing, inPits, wetness }: TrackViewProps) {
  return (
    <svg
      viewBox={viewBoxFor(track)}
      className="size-full"
      role="img"
      aria-label={`Map of ${track.name} showing the position of each car`}
    >
      <Circuit track={track} boxing={boxing} wetness={Math.round(wetness * 50) / 50} />
      {ghost && (
        <circle
          cx={ghost.x}
          cy={ghost.y}
          r={CAR_RADIUS}
          strokeWidth={10}
          className="fill-dusk stroke-fastest"
        />
      )}
      {rivals.map(({ name, point, isFriend }) => (
        <g key={name} transform={`translate(${point.x} ${point.y})`}>
          <circle
            r={RIVAL_RADIUS}
            strokeWidth={6}
            className={`stroke-board ${isFriend ? 'fill-friend' : 'fill-chalk'}`}
          />
          <text
            y={10}
            textAnchor="middle"
            fontSize={29}
            className="fill-board font-bold"
          >
            {name}
          </text>
        </g>
      ))}
      {boxing && (
        <circle
          cx={car.x}
          cy={car.y}
          r={CAR_RADIUS * 1.9}
          strokeWidth={9}
          className="fill-none stroke-marker motion-safe:animate-pulse"
        />
      )}
      <circle
        cx={car.x}
        cy={car.y}
        r={CAR_RADIUS}
        strokeWidth={inPits ? 14 : 10}
        className={inPits ? 'fill-board stroke-chalk' : 'fill-marker stroke-board'}
      />
    </svg>
  )
}

interface CircuitProps {
  track: Track
  boxing: boolean
  /** Rounded by the caller, so a wetting track doesn't redraw every frame. */
  wetness: number
}

/** Everything but the cars. Memoised so only they re-render each frame. */
const Circuit = memo(function Circuit({ track, boxing, wetness }: CircuitProps) {
  const outline = `M${track.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L')}Z`
  return (
    <g fill="none" strokeLinejoin="round">
      <path d={outline} strokeWidth={EDGE_WIDTH} className="stroke-edge" />
      <path d={outline} strokeWidth={ROAD_WIDTH} className="stroke-asphalt" />
      {wetness > 0 && (
        <path d={outline} strokeWidth={ROAD_WIDTH} strokeOpacity={wetness} className="stroke-water" />
      )}
      <StartLine track={track} boxing={boxing} />
    </g>
  )
})

/** Turns yellow when the car will stop there at the end of the lap. */
function StartLine({ track, boxing }: { track: Track; boxing: boolean }) {
  const { x, y } = pointAt(track, 0)
  const ahead = pointAt(track, track.spacing)
  const angle = (Math.atan2(ahead.y - y, ahead.x - x) * 180) / Math.PI
  const reach = EDGE_WIDTH * 0.8
  return (
    <line
      y1={-reach}
      y2={reach}
      strokeWidth={12}
      className={boxing ? 'stroke-marker' : 'stroke-chalk'}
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
