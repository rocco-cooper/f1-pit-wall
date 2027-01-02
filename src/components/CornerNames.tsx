import { memo, useLayoutEffect, useRef, useState } from 'react'
import { cornersThatFit, type CornerName } from '../cornerNames'
import { fromLatLng, type Track } from '../sim'

/** Pixels between the road and a name. */
const GAP = 7

interface CornerNamesProps {
  track: Track
  /** Null for none. */
  corners: readonly CornerName[] | null
  /** Named instead of the others, whether or not there's room, or null without one. */
  selected: CornerName | null
  /** Metres from the middle of the road to its outside. */
  roadside: number
}

/**
 * Names beside the track, for use in its SVG. Their size is in pixels, so they're readable on a
 * small map, which leaves out any it has no room for.
 */
export const CornerNames = memo(function CornerNames({
  track,
  corners,
  selected,
  roadside,
}: CornerNamesProps) {
  const group = useRef<SVGGElement>(null)
  /** Pixels per metre, or null before it's measured. */
  const [scale, setScale] = useState<number | null>(null)

  useLayoutEffect(() => {
    const svg = group.current?.ownerSVGElement
    if (!svg) return
    const measure = () => {
      const { width, height } = svg.getBoundingClientRect()
      const box = svg.viewBox.baseVal
      const next = Math.min(width / box.width, height / box.height)
      setScale(next > 0 ? next : null)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(svg)
    return () => observer.disconnect()
  }, [track])

  const named = (scale: number) => (selected ? [selected] : cornersThatFit(corners ?? [], scale))

  return (
    <g ref={group}>
      {scale !== null &&
        named(scale).map(({ name, place, towards }) => {
          const point = fromLatLng(track, place)
          if (point === null) return null
          const reach = roadside * scale + GAP
          return (
            <text
              key={name}
              // Read by the map's click handler.
              data-corner={name}
              transform={`translate(${point.x} ${point.y}) scale(${1 / scale})`}
              x={towards.x * reach}
              y={towards.y * reach}
              dy="0.35em"
              textAnchor={towards.x < 0 ? 'end' : 'start'}
              fontSize={12}
              strokeWidth={3}
              strokeLinejoin="round"
              className="cursor-pointer fill-chalk stroke-board font-semibold [paint-order:stroke]"
            >
              {name}
            </text>
          )
        })}
    </g>
  )
})
