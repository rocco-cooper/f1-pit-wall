import { useMemo } from 'react'
import { CORNER_NAMES } from '../cornerNames'
import { useImage } from '../hooks/useImage'
import { imageArea, MAP_IMAGES, type MapImage } from '../mapImages'
import { MAP_STYLES, type MapStyle } from '../mapStyle'
import type { CircuitId } from '../sim'
import { TrackView, type TrackViewProps } from './TrackView'

const STYLE_NAMES: Record<MapStyle, string> = {
  night: 'Night',
  satellite: 'Satellite',
  terrain: 'Terrain',
}

interface TrackMapProps
  extends Omit<TrackViewProps, 'background' | 'corners' | 'selectedCorner' | 'tappableCorners'> {
  circuitId: CircuitId
  mapStyle: MapStyle
  onMapStyleChange: (style: MapStyle) => void
  showCorners: boolean
  onShowCornersChange: (show: boolean) => void
  /** The name of the corner to light up, or null for none. */
  selectedCorner: string | null
}

/** The track, with corner names and an image of the real place if chosen. Needs a positioned parent, with room below for a line of text. */
export function TrackMap({
  circuitId,
  mapStyle,
  onMapStyleChange,
  showCorners,
  onShowCornersChange,
  selectedCorner,
  ...view
}: TrackMapProps) {
  const { track } = view
  const corners = CORNER_NAMES[circuitId] ?? null
  const images = MAP_IMAGES[circuitId]
  const image = (mapStyle !== 'night' && images?.[mapStyle]) || null
  const { status, retry } = useImage(image?.src ?? null)
  const background = useMemo(() => {
    const area = image && status === 'ready' ? imageArea(track, image) : null
    return image && area && { src: image.src, ...area }
  }, [track, image, status])

  return (
    <>
      <TrackView
        {...view}
        background={background}
        corners={showCorners ? corners : null}
        selectedCorner={corners?.find(({ name }) => name === selectedCorner) ?? null}
        tappableCorners={corners ?? []}
      />
      {images && (
        // The top left corner is clear of the track at both Monaco and Spa.
        <select
          aria-label="Map style"
          value={mapStyle}
          onChange={(event) => {
            const next = MAP_STYLES.find((style) => style === event.target.value)
            if (next) onMapStyleChange(next)
          }}
          className="absolute top-1 left-1 cursor-pointer rounded-sm border border-edge bg-board px-1 py-0.5 text-chalk hover:border-chalk"
        >
          {MAP_STYLES.map((style) => (
            <option key={style} value={style}>
              {STYLE_NAMES[style]}
            </option>
          ))}
        </select>
      )}
      {corners && (
        // So is the bottom left.
        <label className="absolute bottom-1 left-1 flex cursor-pointer items-center gap-1 rounded-sm border border-edge bg-board px-1 py-0.5 text-chalk hover:border-chalk">
          <input
            type="checkbox"
            checked={showCorners}
            onChange={(event) => onShowCornersChange(event.target.checked)}
            className="cursor-pointer accent-chalk"
          />
          Corners
        </label>
      )}
      {image && (
        <p role="status" className="absolute inset-x-0 top-full pt-0.5 text-xs whitespace-nowrap text-mist">
          {status === 'loading' && 'Loading map image…'}
          {status === 'failed' && (
            <>
              Map image unavailable.{' '}
              <button
                type="button"
                onClick={retry}
                className="cursor-pointer underline decoration-edge underline-offset-2 hover:decoration-chalk"
              >
                Try again
              </button>
            </>
          )}
          {status === 'ready' && <Credit image={image} />}
        </p>
      )}
    </>
  )
}

function Credit({ image: { source, license } }: { image: MapImage }) {
  const link = ({ text, href }: MapImage['source']) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline decoration-edge underline-offset-2 hover:decoration-chalk"
    >
      {text}
    </a>
  )
  return (
    <>
      {link(source)}, edited · {link(license)}
    </>
  )
}
