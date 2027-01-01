import { toMs } from './format'
import { circuitById, MADERA, type Circuit, type CircuitId, type Stint, type TireCompound } from './sim'

/** Race numbers run from 0 up to this, so they have at most six digits. */
const RACE_COUNT = 1_000_000

const PARAM = 'race'
/** The circuit. Left out for Madera, the only one there was at first. */
const TRACK_PARAM = 'track'
/** A time to beat, in seconds. */
const TARGET_PARAM = 'beat'
/** The tire plan of a car to race, such as M5-I6-M9. */
const PLAN_PARAM = 'plan'

const COMPOUND_CODES: Record<TireCompound, string> = {
  soft: 'S',
  medium: 'M',
  hard: 'H',
  inter: 'I',
}
const COMPOUNDS_BY_CODE = new Map(
  Object.entries(COMPOUND_CODES).map(([compound, code]) => [code, compound as TireCompound]),
)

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

/** The tire plan in a URL's query, or null without one for a valid race of `raceLaps`. */
export function readPlan(search: string, raceLaps: number): readonly Stint[] | null {
  const value = new URLSearchParams(search).get(PLAN_PARAM)
  if (readRace(search) === null || value === null) return null
  const plan: Stint[] = []
  for (const code of value.split('-')) {
    const compound = COMPOUNDS_BY_CODE.get(code[0])
    if (compound === undefined || !/^[1-9]\d?$/.test(code.slice(1))) return null
    plan.push({ compound, laps: Number(code.slice(1)) })
  }
  return plan.reduce((total, { laps }) => total + laps, 0) === raceLaps ? plan : null
}

interface RaceInLink {
  /** Null if it's missing or not valid. */
  readonly race: number | null
  /** Madera unless the query names another one. */
  readonly circuit: Circuit
  readonly plan: readonly Stint[] | null
  readonly target: number | null
}

/** Everything a URL's query says about a race. */
export function readLink(search: string): RaceInLink {
  const race = readRace(search)
  const circuit = circuitById(new URLSearchParams(search).get(TRACK_PARAM) ?? MADERA.id)
  // A challenge meant for a track that isn't there would make no sense on another.
  if (circuit === null) return { race, circuit: MADERA, plan: null, target: null }
  return { race, circuit, plan: readPlan(search, circuit.raceLaps), target: readTarget(search) }
}

/** What a link can challenge its reader with. A plan gives the time too, so it's used if both are set. */
export interface LinkChallenge {
  /** A time to beat, in seconds. */
  readonly target?: number | null
  /** The tire plan of a car to race. */
  readonly plan?: readonly Stint[] | null
}

/** The same URL, pointing at the given race, with a challenge if there is one. Madera is the usual track. */
export function linkToRace(
  href: string,
  race: number,
  { track = MADERA.id, target = null, plan = null }: LinkChallenge & { track?: CircuitId } = {},
): string {
  const url = new URL(href)
  url.searchParams.set(PARAM, String(race))
  url.searchParams.delete(TRACK_PARAM)
  url.searchParams.delete(TARGET_PARAM)
  url.searchParams.delete(PLAN_PARAM)
  if (track !== MADERA.id) url.searchParams.set(TRACK_PARAM, track)
  if (plan !== null) {
    const codes = plan.map(({ compound, laps }) => COMPOUND_CODES[compound] + laps)
    url.searchParams.set(PLAN_PARAM, codes.join('-'))
  } else if (target !== null) url.searchParams.set(TARGET_PARAM, (toMs(target) / 1000).toFixed(3))
  return url.href
}
