/** Race numbers run from 0 up to this, so they have at most six digits. */
const RACE_COUNT = 1_000_000

const PARAM = 'race'

/** Picks a race at random. Its number is the seed for the weather. */
export function randomRace(): number {
  return Math.floor(Math.random() * RACE_COUNT)
}

/** The race number in a URL's query, or null if it's missing or not valid. */
export function readRace(search: string): number | null {
  const value = new URLSearchParams(search).get(PARAM)
  return value !== null && /^\d{1,6}$/.test(value) ? Number(value) : null
}

/** The same URL, pointing at the given race. */
export function linkToRace(href: string, race: number): string {
  const url = new URL(href)
  url.searchParams.set(PARAM, String(race))
  return url.href
}
