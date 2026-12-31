import { expect, test } from 'vitest'
import { linkToRace, randomRace, readRace } from './raceLink'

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
