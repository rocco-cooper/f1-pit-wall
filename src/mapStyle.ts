/** What is drawn under the track. Night is the plain map. */
export const MAP_STYLES = ['night', 'satellite', 'terrain'] as const
export type MapStyle = (typeof MAP_STYLES)[number]

/** Other pages on the same domain share the storage, so it's named after the app. */
const KEY = 'f1-pit-wall:map-style'

/** The style chosen last time on this device, or Night. */
export function readMapStyle(): MapStyle {
  try {
    const saved = localStorage.getItem(KEY)
    return MAP_STYLES.find((style) => style === saved) ?? 'night'
  } catch {
    return 'night' // The browser blocks storage.
  }
}

export function saveMapStyle(style: MapStyle): void {
  try {
    localStorage.setItem(KEY, style)
  } catch {
    // Blocked or full. The style still lasts until the page is closed.
  }
}
