import type { CircuitId, LatLng } from './sim'

export interface CornerName {
  readonly name: string
  /** A point of the circuit's trace, in the corner. */
  readonly place: LatLng
  /**
   * Which way the name sits from the corner: x is right, y is down. Must point off the road.
   * A length of 1 just clears a road that runs straight past.
   */
  readonly towards: { readonly x: number; readonly y: number }
  /** The smallest map with room for the name, in pixels per metre. Left out if it fits on any. */
  readonly minScale?: number
}

/** In driving order. Madera isn't a real place, so it has none. */
export const CORNER_NAMES: Partial<Record<CircuitId, readonly CornerName[]>> = {
  monaco: [
    { name: 'Sainte-Dévote', place: { lat: 43.736895, lng: 7.421441 }, towards: { x: -1, y: 0 } },
    { name: 'Casino', place: { lat: 43.739494, lng: 7.427171 }, towards: { x: -1, y: 0 } },
    // Past the road down to the tunnel, because there's no room before it.
    { name: 'Hairpin', place: { lat: 43.740219, lng: 7.429676 }, towards: { x: 3.25, y: 0.75 } },
    { name: 'Rascasse', place: { lat: 43.732495, lng: 7.423468 }, towards: { x: 1, y: -0.25 } },
  ],
  spa: [
    // On the right, because the map style menu is on the left. The road also leaves that way.
    { name: 'La Source', place: { lat: 50.446184, lng: 5.963473 }, towards: { x: 2.7, y: 0 } },
    { name: 'Eau Rouge', place: { lat: 50.442502, lng: 5.970493 }, towards: { x: 1, y: -0.75 } },
    // On phones it's only 5 pixels from Eau Rouge.
    {
      name: 'Raidillon',
      place: { lat: 50.442022, lng: 5.971546 },
      towards: { x: 1.5, y: 0.5 },
      minScale: 0.085,
    },
    // The first and slower of its two bends. Other roads are close on both sides.
    {
      name: 'Pouhon',
      place: { lat: 50.433867, lng: 5.972582 },
      towards: { x: -0.25, y: -1.75 },
      minScale: 0.16,
    },
    // The second and slower of its two bends.
    { name: 'Blanchimont', place: { lat: 50.43686, lng: 5.968095 }, towards: { x: -1.25, y: 0 } },
  ],
}

/** The corners with room for their names on a map of this scale, in pixels per metre. */
export function cornersThatFit(corners: readonly CornerName[], scale: number): readonly CornerName[] {
  return corners.filter(({ minScale = 0 }) => scale >= minScale)
}

/** Other pages on the same domain share the storage, so it's named after the app. */
const KEY = 'f1-pit-wall:corner-names'

/** Whether names were on last time on this device. They start on. */
export function readShowCorners(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true // The browser blocks storage.
  }
}

export function saveShowCorners(show: boolean): void {
  try {
    localStorage.setItem(KEY, show ? 'on' : 'off')
  } catch {
    // Blocked or full. The choice still lasts until the page is closed.
  }
}
