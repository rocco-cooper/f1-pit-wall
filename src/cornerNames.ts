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
}

/** In driving order. Madera isn't a real place, so it has none. */
export const CORNER_NAMES: Partial<Record<CircuitId, readonly CornerName[]>> = {
  monaco: [
    { name: 'Sainte-Dévote', place: { lat: 43.736895, lng: 7.421441 }, towards: { x: -1, y: 0 } },
  ],
  spa: [
    // On the right, because the map style menu is on the left. The road also leaves that way.
    { name: 'La Source', place: { lat: 50.446184, lng: 5.963473 }, towards: { x: 2.7, y: 0 } },
    { name: 'Eau Rouge', place: { lat: 50.442502, lng: 5.970493 }, towards: { x: 1, y: -0.75 } },
  ],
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
