import { expect, test } from 'vitest'
import { linkToRace, randomRace, readLink, readPlan, readRace, readTarget } from './raceLink'
import { circuitById, type Stint } from './sim'

const PAGE = 'https://example.com/f1-pit-wall/'

test('a link leads back to its race', () => {
  for (const race of [0, 7, 482913, 999_999]) {
    expect(readRace(new URL(linkToRace(PAGE, race)).search)).toBe(race)
  }
})

test('a new race replaces the old one and leaves the rest of the URL alone', () => {
  expect(linkToRace(`${PAGE}?race=1&from=chat#top`, 2)).toBe(`${PAGE}?race=2&from=chat#top`)
})

test('missing and invalid race numbers are ignored', () => {
  const invalid = ['', '?race=', '?race=abc', '?race=-5', '?race=1.5', '?race=1e3', '?race=1000000']
  for (const search of invalid) expect(readRace(search), search).toBeNull()
})

test('random races can be linked to', () => {
  for (let i = 0; i < 1000; i++) {
    const race = randomRace()
    expect(readRace(`?race=${race}`)).toBe(race)
  }
})

test('a link can carry a time to beat', () => {
  const url = new URL(linkToRace(PAGE, 482913, { target: 1623.8379 }))
  expect(url.search).toBe('?race=482913&beat=1623.837')
  expect(readTarget(url.search)).toBe(1623.837)
})

test('a link without a time or plan drops the old one', () => {
  expect(linkToRace(`${PAGE}?race=1&beat=99.000`, 2)).toBe(`${PAGE}?race=2`)
  expect(linkToRace(`${PAGE}?race=1&plan=M20`, 2)).toBe(`${PAGE}?race=2`)
})

const PLAN: readonly Stint[] = [
  { compound: 'soft', laps: 3 },
  { compound: 'inter', laps: 6 },
  { compound: 'medium', laps: 1 },
  { compound: 'hard', laps: 10 },
]

test('a link can carry a tire plan', () => {
  const url = new URL(linkToRace(PAGE, 100, { plan: PLAN }))
  expect(url.search).toBe('?race=100&plan=S3-I6-M1-H10')
  expect(readPlan(url.search, 20)).toEqual(PLAN)
})

test('a plan replaces a time to beat, and the other way round', () => {
  expect(linkToRace(`${PAGE}?race=1&beat=99.000`, 1, { plan: [{ compound: 'hard', laps: 20 }] })).toBe(
    `${PAGE}?race=1&plan=H20`,
  )
  expect(linkToRace(`${PAGE}?race=1&plan=H20`, 1, { target: 99 })).toBe(`${PAGE}?race=1&beat=99.000`)
})

test('invalid plans, and plans without a race, are ignored', () => {
  const invalid = ['', 'M', '20', 'X20', 'm20', 'M19', 'M21', 'M10-M11', 'M0-H20', 'M10-', 'M10--H10', 'M10,H10', 'M-5-H25', 'M1.5']
  for (const plan of invalid) expect(readPlan(`?race=7&plan=${plan}`, 20), plan).toBeNull()
  expect(readPlan('?race=7', 20)).toBeNull()
  expect(readPlan('?plan=M20', 20)).toBeNull()
  expect(readPlan('?race=abc&plan=M20', 20)).toBeNull()
})

test('invalid times, and times without a race, are ignored', () => {
  const invalid = ['', 'beat=', 'beat=abc', 'beat=-5', 'beat=0', 'beat=1e3', 'beat=1.2345', 'beat=1000000']
  for (const query of invalid) expect(readTarget(`?race=7&${query}`), query).toBeNull()
  expect(readTarget('?beat=1623.837')).toBeNull()
  expect(readTarget('?race=abc&beat=1623.837')).toBeNull()
})

test('a link without a track is for Madera', () => {
  const link = readLink('?race=100&plan=M5-I6-M9')
  expect(link).toMatchObject({ race: 100, plan: [{ laps: 5 }, { laps: 6 }, { laps: 9 }] })
  expect(link.circuit.id).toBe('madera')
  expect(readLink('?race=7&beat=1623.837')).toMatchObject({ circuit: { id: 'madera' }, target: 1623.837 })
  expect(readLink('')).toMatchObject({ race: null, circuit: { id: 'madera' }, plan: null, target: null })
})

test('Madera stays out of links, and other tracks are in them', () => {
  expect(linkToRace(`${PAGE}?race=1&track=spa`, 2, { track: 'madera' })).toBe(`${PAGE}?race=2`)
  const plan: Stint[] = [{ compound: 'hard', laps: 20 }]
  const link = linkToRace(PAGE, 100, { track: 'monaco', plan })
  expect(link).toBe(`${PAGE}?race=100&track=monaco&plan=H20`)
  expect(readLink(new URL(link).search)).toEqual({
    race: 100,
    circuit: circuitById('monaco'),
    plan,
    target: null,
  })
})

test('a plan has to fit the laps of its track', () => {
  expect(readLink('?race=7&track=spa&plan=M6-H7').plan).toHaveLength(2)
  expect(readLink('?race=7&track=spa&plan=M10-H10').plan).toBeNull()
  expect(readLink('?race=7&plan=M6-H7').plan).toBeNull()
})

test('an unknown track falls back to Madera, without the challenge meant for another track', () => {
  for (const track of ['', 'monza', 'Monaco', 'toString']) {
    expect(readLink(`?race=7&track=${track}&plan=M20&beat=1500`), track).toMatchObject({
      race: 7,
      circuit: { id: 'madera' },
      plan: null,
      target: null,
    })
  }
})
