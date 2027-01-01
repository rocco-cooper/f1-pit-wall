import monacoSatellite from './maps/monaco-satellite.webp'
import monacoTerrain from './maps/monaco-terrain.webp'
import spaSatellite from './maps/spa-satellite.webp'
import spaTerrain from './maps/spa-terrain.webp'
import type { MapStyle } from './mapStyle'
import { fromLatLng, type CircuitId, type LatLng, type Track } from './sim'

interface Link {
  readonly text: string
  readonly href: string
}

export interface MapImage {
  readonly src: string
  /** The corners of the image. */
  readonly northWest: LatLng
  readonly southEast: LatLng
  /** Shown with the image, because its license asks for it. More in `maps/CREDITS.md`. */
  readonly source: Link
  readonly license: Link
}

type ImageStyle = Exclude<MapStyle, 'night'>

const MONACO_AREA = {
  northWest: { lat: 43.74199667477544, lng: 7.404588308176185 },
  southEast: { lat: 43.73146252114005, lng: 7.446979806433786 },
}
const SPA_AREA = {
  northWest: { lat: 50.44810812305102, lng: 5.917562102608936 },
  southEast: { lat: 50.425770944735206, lng: 6.019592752579231 },
}

const OPEN_LICENSE = {
  text: 'Licence Ouverte 2.0',
  href: 'https://www.etalab.gouv.fr/wp-content/uploads/2017/04/ETALAB-Licence-Ouverte-v2.0.pdf',
}
const CC_BY = { text: 'CC BY 4.0', href: 'https://creativecommons.org/licenses/by/4.0/' }

/** Madera isn't a real place, so it has none. */
export const MAP_IMAGES: Partial<Record<CircuitId, Readonly<Record<ImageStyle, MapImage>>>> = {
  monaco: {
    satellite: {
      ...MONACO_AREA,
      src: monacoSatellite,
      source: { text: '© IGN, June 2023', href: 'https://www.data.gouv.fr/datasets/bd-ortho-r' },
      license: OPEN_LICENSE,
    },
    terrain: {
      ...MONACO_AREA,
      src: monacoTerrain,
      source: { text: '© IGN, LiDAR HD', href: 'https://www.data.gouv.fr/datasets/mns-lidar-hd/' },
      license: OPEN_LICENSE,
    },
  },
  spa: {
    satellite: {
      ...SPA_AREA,
      src: spaSatellite,
      source: {
        text: '© SPW, spring 2025',
        href: 'https://metawal.wallonie.be/geonetwork/srv/api/records/c28d5647-4b33-4cec-baa5-dda1f8443678',
      },
      license: CC_BY,
    },
    terrain: {
      ...SPA_AREA,
      src: spaTerrain,
      source: {
        text: '© SPW, 2021–2022',
        href: 'https://metawal.wallonie.be/geonetwork/srv/api/records/89b00953-efdb-449b-baec-1c8e7ce483b5',
      },
      license: CC_BY,
    },
  },
}

/** Where an image goes on a track's map, in metres. */
export interface ImageArea {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Null for a track that isn't real. The images use Web Mercator, which over an area this small
 * is a plain rectangle to within 0.2 m.
 */
export function imageArea(track: Track, { northWest, southEast }: MapImage): ImageArea | null {
  const from = fromLatLng(track, northWest)
  const to = fromLatLng(track, southEast)
  if (from === null || to === null) return null
  return { x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y }
}
