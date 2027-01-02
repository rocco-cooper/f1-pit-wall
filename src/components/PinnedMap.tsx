import type { Ref } from 'react'
import type { CornerName } from '../cornerNames'
import { TrackView, type TrackViewProps } from './TrackView'

interface PinnedMapProps
  extends Omit<TrackViewProps, 'background' | 'corners' | 'selectedCorner' | 'tappableCorners'> {
  ref: Ref<HTMLDivElement>
  corners: readonly CornerName[]
  selectedCorner: CornerName
}

/**
 * A small map for phones that stays at the top of the screen while its parent scrolls under it.
 * Always the plain map, since an image would need its credit. Hidden from screen readers, because
 * it repeats the main map. The rows in the corner speeds panel leave room for its height.
 */
export function PinnedMap({ ref, corners, ...view }: PinnedMapProps) {
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="sticky top-0 z-10 -mx-5 mb-2 h-36 border-b border-edge/50 bg-dusk px-5 py-2"
    >
      <TrackView {...view} background={null} corners={null} tappableCorners={corners} />
    </div>
  )
}
