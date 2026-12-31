import { toMs } from './format'

/** Race numbers run from 0 up to this, so they have at most six digits. */
const RACE_COUNT = 1_000_000

const PARAM = 'race'
/** A time to beat, in seconds. */
const TARGET_PARAM = 'beat'

/** Picks a race at random. Its number is the seed for the weather. */
export function randomRace(): number {
  return Math.floor(Math.random() * RACE_COUNT)
}

/** The race number in a URL's query, or null if it's missing or not valid. */
export function readRace(search: string): number | null {
  const value = new URLSearchParams(search).get(PARAM)
  return value !== null && /^\d{1,6}$/.test(value) ? Number(value) : null
}

/** The time to beat in a URL's query, or null without a valid one for a valid race. */
export function readTarget(search: string): number | null {
  const value = new URLSearchParams(search).get(TARGET_PARAM)
  if (readRace(search) === null || value === null) return null
  return /^\d{1,6}(\.\d{1,3})?$/.test(value) && Number(value) > 0 ? Number(value) : null
}

/** The same URL, pointing at the given race, with a time to beat if there is one. */
export function linkToRace(href: string, race: number, target: number | null = null): string {
  const url = new URL(href)
  url.searchParams.set(PARAM, String(race))
  if (target === null) url.searchParams.delete(TARGET_PARAM)
  else url.searchParams.set(TARGET_PARAM, (toMs(target) / 1000).toFixed(3))
  return url.href
}
