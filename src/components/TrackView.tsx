import { memo, useMemo } from 'react'
import { mapLayout, type MapLayout } from '../mapLayout'
import { pointAt, type Track, type Vec2 } from '../sim'

/** Multiplied by the size in the map's layout to get metres. */
const CAR_RADIUS = 27
const RIVAL_RADIUS = 21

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
  const layout = useMemo(() => mapLayout(track), [track])
  const { size, viewBox } = layout
  return (
    <svg
      viewBox={viewBox.join(' ')}
      className="size-full"
      role="img"
      aria-label={`Map of ${track.name} showing the position of each car`}
    >
      <Circuit track={track} layout={layout} boxing={boxing} wetness={Math.round(wetness * 50) / 50} />
      {ghost && (
        <circle
          cx={ghost.x}
          cy={ghost.y}
          r={CAR_RADIUS * size}
          strokeWidth={10 * size}
          className="fill-dusk stroke-fastest"
        />
      )}
      {rivals.map(({ name, point, isFriend }) => (
        <g key={name} transform={`translate(${point.x} ${point.y}) scale(${size})`}>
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
          r={CAR_RADIUS * 1.9 * size}
          strokeWidth={9 * size}
          className="fill-none stroke-marker motion-safe:animate-pulse"
        />
      )}
      <circle
        cx={car.x}
        cy={car.y}
        r={CAR_RADIUS * size}
        strokeWidth={(inPits ? 14 : 10) * size}
        className={inPits ? 'fill-board stroke-chalk' : 'fill-marker stroke-board'}
      />
    </svg>
  )
}

interface CircuitProps {
  track: Track
  layout: MapLayout
  boxing: boolean
  /** Rounded by the caller, so a wetting track doesn't redraw every frame. */
  wetness: number
}

/** Everything but the cars. Memoised so only they re-render each frame. */
const Circuit = memo(function Circuit({ track, layout, boxing, wetness }: CircuitProps) {
  const outline = `M${track.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L')}Z`
  return (
    <g fill="none" strokeLinejoin="round">
      <path d={outline} strokeWidth={layout.edge} className="stroke-edge" />
      <path d={outline} strokeWidth={layout.road} className="stroke-asphalt" />
      {wetness > 0 && (
        <path d={outline} strokeWidth={layout.road} strokeOpacity={wetness} className="stroke-water" />
      )}
      <StartLine track={track} size={layout.size} boxing={boxing} />
    </g>
  )
})

/** Turns yellow when the car will stop there at the end of the lap. */
function StartLine({ track, size, boxing }: { track: Track; size: number; boxing: boolean }) {
  const { x, y } = pointAt(track, 0)
  const ahead = pointAt(track, track.spacing)
  const angle = (Math.atan2(ahead.y - y, ahead.x - x) * 180) / Math.PI
  const reach = 37 * size
  return (
    <line
      y1={-reach}
      y2={reach}
      strokeWidth={12 * size}
      className={boxing ? 'stroke-marker' : 'stroke-chalk'}
      transform={`translate(${x} ${y}) rotate(${angle})`}
    />
  )
}
