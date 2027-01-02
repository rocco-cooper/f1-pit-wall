import { describe, expect, test } from 'vitest'
import { CORNER_NAMES } from './cornerNames'
import { cornerSpeeds, cornersPassed, stretchOf, totalLost } from './cornerSpeeds'
import {
  circuitById,
  createSimulation,
  createWeather,
  DEFAULT_CAR,
  fromLatLng,
  type SimConfig,
  type SimState,
} from './sim'

type Id = 'monaco' | 'spa'

function raceAt(id: Id, race: number) {
  const { track, pit, raceLaps } = circuitById(id)!
  const { shower } = createWeather(race)
  const config: SimConfig = {
    track,
    car: DEFAULT_CAR,
    pit,
    startingCompound: 'medium',
    startingFuel: 100,
    raceLaps,
    shower,
  }
  const corners = CORNER_NAMES[id]!
  const sim = createSimulation(config)
  const speeds = (state: SimState) => cornerSpeeds(track, corners, state, shower)
  return { track, corners, sim, speeds }
}

/** A whole race on mediums. */
function finished(id: Id, race: number) {
  const { sim, speeds } = raceAt(id, race)
  return speeds(sim.advance(10_000))
}

/** Runs to a distance into a lap. */
function driveTo({ sim }: ReturnType<typeof raceAt>, lap: number, distance: number): SimState {
  let state = sim.getState()
  while (state.lap < lap || state.distance < distance) state = sim.advance(1 / 60)
  return state
}

test.each(['monaco', 'spa'] as const)('every stretch at %s is the 150 m around its corner', (id) => {
  const { track, corners } = raceAt(id, 100)
  for (const corner of corners) {
    const { from, at, to } = stretchOf(track, corner)
    const place = fromLatLng(track, corner.place)!
    const point = track.points[at]
    expect(Math.hypot(point.x - place.x, point.y - place.y)).toBeLessThan(track.spacing)
    expect(from).toBeGreaterThanOrEqual(0)
    expect(to).toBeLessThan(track.points.length)
    expect(Math.abs((at - from) * track.spacing - 75)).toBeLessThan(track.spacing)
    expect(Math.abs((to - at) * track.spacing - 75)).toBeLessThan(track.spacing)
  }
})

// Averaging over 5 m hides the very slowest instant, most of all at Eau Rouge and Raidillon.
test.each([
  { id: 'monaco', lap: 2 },
  { id: 'monaco', lap: 7 },
  { id: 'spa', lap: 2 },
  { id: 'spa', lap: 5 },
] as const)('speeds on lap $lap at $id are at most 3 km/h above the engine’s own', ({ id, lap }) => {
  const race = raceAt(id, 100)
  const { track, corners, sim, speeds } = race
  const places = corners.map(({ place }) => {
    const { x, y } = fromLatLng(track, place)!
    const away = track.points.map((p) => Math.hypot(p.x - x, p.y - y))
    return away.indexOf(Math.min(...away)) * track.spacing
  })
  const slowest = places.map(() => Infinity)
  let state = driveTo(race, lap, 0)
  while (state.lap === lap) {
    places.forEach((place, i) => {
      if (Math.abs(state.distance - place) < 75) slowest[i] = Math.min(slowest[i], state.speed)
    })
    state = sim.advance(1 / 240)
  }
  speeds(state).forEach(({ passes }, i) => {
    const above = (passes[lap - 1].speed - slowest[i]) * 3.6
    expect(above).toBeGreaterThan(-0.1)
    expect(above).toBeLessThan(3)
  })
})

test('worn tires are slower and lose more time every lap', () => {
  const [{ passes, fastest }] = finished('monaco', 104)
  expect(passes).toHaveLength(20)
  expect(fastest!.lap).toBe(2)
  for (let i = 2; i < passes.length; i++) {
    expect(passes[i].wet).toBe(false)
    expect(passes[i].speed).toBeLessThan(passes[i - 1].speed)
    expect(passes[i].lost!).toBeGreaterThan(passes[i - 1].lost!)
  }
  expect(passes[19].speed * 3.6).toBeCloseTo(65.8, 0)
  expect(passes[19].lost!).toBeCloseTo(0.66, 1)
})

test('a wet track is slower than a dry one on the same tires', () => {
  const dry = finished('spa', 104)
  const wet = finished('spa', 100)
  wet.forEach(({ passes }, i) => {
    expect(passes[4].wet).toBe(true)
    expect(dry[i].passes[4].wet).toBe(false)
    expect(passes[4].speed).toBeLessThan(dry[i].passes[4].speed * 0.8)
    expect(passes[4].lost!).toBeGreaterThan(dry[i].passes[4].lost! + 1)
    // It has dried by the end.
    expect(passes.at(-1)!.wet).toBe(false)
  })
})

test('is the same every time, and leaves the recordings alone', () => {
  const freeze = (value: unknown): void => {
    if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return
    Object.freeze(value)
    Object.values(value).forEach(freeze)
  }
  const { sim, speeds } = raceAt('spa', 100)
  const state = sim.advance(10_000)
  const before = JSON.stringify(state)
  freeze(state)
  expect(speeds(state)).toEqual(speeds(state))
  expect(JSON.stringify(state)).toBe(before)
  expect(speeds(state)).toEqual(finished('spa', 100))
})

describe('during a race', () => {
  test('a corner only counts once the car is 75 m past it', () => {
    const race = raceAt('spa', 104)
    const counts = (state: SimState) => race.speeds(state).map(({ passes }) => passes.length)
    const passed = ({ trace }: SimState) => cornersPassed(race.track, race.corners, trace)
    const entering = driveTo(race, 1, 290)
    expect(counts(entering)).toEqual([0, 0, 0, 0, 0])
    expect(passed(entering)).toBe(0)
    const through = driveTo(race, 1, 330)
    expect(counts(through)).toEqual([1, 0, 0, 0, 0])
    expect(passed(through)).toBe(1)
    expect(counts(driveTo(race, 1, 1000))).toEqual([1, 1, 0, 0, 0])
    expect(counts(driveTo(race, 2, 0))).toEqual([1, 1, 1, 1, 1])
    expect(counts(driveTo(race, 2, 330))).toEqual([2, 1, 1, 1, 1])
  })

  test('lap 1 has nothing to compare with', () => {
    const race = raceAt('monaco', 104)
    const [corner] = race.speeds(driveTo(race, 1, 400))
    expect(corner.fastest).toBeNull()
    expect(corner.passes[0].lost).toBeNull()
    expect(corner.passes[0].speed * 3.6).toBeGreaterThan(70)
    expect(totalLost(corner)).toBeNull()
  })

  test('a new fastest lap becomes the one to compare with', () => {
    const race = raceAt('spa', 104)
    const [, before] = race.speeds(driveTo(race, 2, 1100))
    expect(before.fastest!.lap).toBe(1)
    expect(before.passes[0].lost).toBe(0)
    const [, after] = race.speeds(driveTo(race, 3, 0))
    expect(after.fastest!.lap).toBe(2)
    expect(after.passes[1].lost).toBe(0)
    // Lap 1 was slower overall, but quicker here, so it counts as a gain.
    expect(after.passes[0].lost!).toBeLessThan(0)
    expect(totalLost(after)).toBeCloseTo(after.passes[0].lost!)
  })

  test('the wait in the pits isn’t counted', () => {
    const race = raceAt('monaco', 104)
    driveTo(race, 3, 100)
    race.sim.requestBox('medium')
    const [{ passes }] = race.speeds(driveTo(race, 4, 400))
    expect(passes).toHaveLength(4)
    expect(Math.abs(passes[3].lost!)).toBeLessThan(0.2)
  })

  test('a reset clears it', () => {
    const race = raceAt('monaco', 104)
    driveTo(race, 2, 400)
    const [{ passes, fastest }] = race.speeds(race.sim.reset())
    expect(passes).toEqual([])
    expect(fastest).toBeNull()
  })
})
