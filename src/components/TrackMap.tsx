import { useMemo } from 'react'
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

interface TrackMapProps extends Omit<TrackViewProps, 'background'> {
  circuitId: CircuitId
  mapStyle: MapStyle
  onMapStyleChange: (style: MapStyle) => void
}

/** The track, over an image of the real place if one is chosen. Needs a positioned parent, with room below for a line of text. */
export function TrackMap({ circuitId, mapStyle, onMapStyleChange, ...view }: TrackMapProps) {
  const { track } = view
  const images = MAP_IMAGES[circuitId]
  const image = (mapStyle !== 'night' && images?.[mapStyle]) || null
  const { status, retry } = useImage(image?.src ?? null)
  const background = useMemo(() => {
    const area = image && status === 'ready' ? imageArea(track, image) : null
    return image && area && { src: image.src, ...area }
  }, [track, image, status])

  return (
    <>
      <TrackView {...view} background={background} />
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
