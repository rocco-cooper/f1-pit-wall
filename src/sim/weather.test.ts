import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import { createSimulation, DEFAULT_PIT, FIXED_STEP, initialState, type SimConfig } from './simulation'
import { COMPOUNDS, freshTires, tireGrip, type TireCompound } from './tires'
import { testCircuit } from './tracks/testCircuit'
import {
  createWeather,
  DRYING_TIME,
  DURATION_RANGE,
  EXACT_FROM,
  FALSE_ALARM_SHARE,
  forecastAt,
  HEAVY_SHARE,
  LIGHT_PEAK_RANGE,
  LIGHT_SHARE,
  START_RANGE,
  wetnessAt,
  WETTING_TIME,
  type Shower,
  type Weather,
} from './weather'

/** Rain starts around lap 5 and lasts about five laps. */
const SHOWER: Shower = { start: 300, duration: 360, peak: 1 }
const { start, duration } = SHOWER

const configWith = (startingCompound: TireCompound, shower: Shower | null): SimConfig => ({
  track: testCircuit,
  car: DEFAULT_CAR,
  pit: DEFAULT_PIT,
  startingCompound,
  startingFuel: 100,
  raceLaps: 100,
  shower,
})

/** Total time for 14 laps, stopping at the end of the given laps. */
function raceTime(
  startingCompound: TireCompound,
  stops: Record<number, TireCompound>,
  shower: Shower | null,
) {
  const sim = createSimulation(configWith(startingCompound, shower))
  for (let lap = 1; lap <= 14; lap++) {
    if (stops[lap]) sim.requestBox(stops[lap])
    while (sim.getState().lap === lap) sim.advance(FIXED_STEP)
  }
  return sim.getState().laps.reduce((total, { time }) => total + time, 0)
}

const end = start + duration

describe('track wetness', () => {
  it('rises in the rain, then falls until the track is dry', () => {
    expect(wetnessAt(SHOWER, 0)).toBe(0)
    expect(wetnessAt(SHOWER, start)).toBe(0)
    expect(wetnessAt(SHOWER, start + WETTING_TIME / 2)).toBeCloseTo(0.5)
    expect(wetnessAt(SHOWER, start + WETTING_TIME)).toBe(1)
    expect(wetnessAt(SHOWER, end)).toBe(1)
    expect(wetnessAt(SHOWER, end + DRYING_TIME / 2)).toBeCloseTo(0.5)
    expect(wetnessAt(SHOWER, end + DRYING_TIME)).toBe(0)
  })

  it('stays between dry and fully wet', () => {
    for (let t = 0; t < end + 2 * DRYING_TIME; t++) {
      expect(wetnessAt(SHOWER, t)).toBeGreaterThanOrEqual(0)
      expect(wetnessAt(SHOWER, t)).toBeLessThanOrEqual(1)
    }
  })

  it('never fully soaks the track in a short shower', () => {
    const short: Shower = { start: 10, duration: WETTING_TIME / 2, peak: 1 }
    expect(wetnessAt(short, 10 + WETTING_TIME / 2)).toBeCloseTo(0.5)
    expect(wetnessAt(short, 10 + WETTING_TIME)).toBeLessThan(0.5)
  })

  it('goes no higher than the peak in light rain, then dries at the usual rate', () => {
    const light: Shower = { ...SHOWER, peak: 0.5 }
    expect(wetnessAt(light, start + WETTING_TIME / 4)).toBeCloseTo(0.25)
    expect(wetnessAt(light, start + WETTING_TIME)).toBe(0.5)
    expect(wetnessAt(light, end)).toBe(0.5)
    expect(wetnessAt(light, end + DRYING_TIME / 4)).toBeCloseTo(0.25)
    expect(wetnessAt(light, end + DRYING_TIME / 2)).toBe(0)
  })

  it('is always zero without a shower', () => {
    expect(wetnessAt(null, 1000)).toBe(0)
  })
})

describe('weather', () => {
  const seeds = Array.from({ length: 500 }, (_, i) => i * 7919)

  it('is the same for the same seed, and different for others', () => {
    expect(createWeather(42)).toEqual(createWeather(42))
    expect(new Set(seeds.map((seed) => createWeather(seed).startError.early)).size).toBe(seeds.length)
  })

  it('uses the whole of each range, and nothing outside it', () => {
    const all = seeds.map(createWeather)
    const showers = all.flatMap(({ shower }) => shower ?? [])
    for (const [values, [min, max]] of [
      [all.flatMap(({ rainDue }) => rainDue ?? []), START_RANGE],
      [showers.map((s) => s.duration), DURATION_RANGE],
      [showers.map((s) => s.peak).filter((peak) => peak < 1), LIGHT_PEAK_RANGE],
    ] as const) {
      const margin = (max - min) * 0.05
      expect(Math.min(...values)).toBeGreaterThanOrEqual(min)
      expect(Math.min(...values)).toBeLessThan(min + margin)
      expect(Math.max(...values)).toBeLessThanOrEqual(max)
      expect(Math.max(...values)).toBeGreaterThan(max - margin)
    }
  })

  it('mixes heavy rain, light rain, false alarms and dry races', () => {
    const all = Array.from({ length: 5000 }, (_, seed) => createWeather(seed))
    const share = (matches: (weather: Weather) => boolean) => all.filter(matches).length / all.length
    expect(share(({ shower }) => shower?.peak === 1)).toBeCloseTo(HEAVY_SHARE, 1)
    expect(share(({ shower }) => shower !== null && shower.peak < 1)).toBeCloseTo(LIGHT_SHARE, 1)
    expect(share((w) => w.shower === null && w.rainDue !== null)).toBeCloseTo(FALSE_ALARM_SHARE, 1)
    for (const { shower, rainDue } of all) if (shower) expect(shower.start).toBe(rainDue)
  })

  it('keeps the shower of a race shared before there were other kinds', () => {
    const { shower } = createWeather(482913)
    expect(shower?.start).toBeCloseTo(204.286, 3)
    expect(shower?.duration).toBeCloseTo(388.136, 3)
    expect(shower?.peak).toBe(1)
  })
})

describe('forecast', () => {
  const weather: Weather = {
    shower: SHOWER,
    rainDue: start,
    startError: { early: 0.2, late: 0.4 },
    endError: { early: 0.3, late: 0.1 },
  }

  it('gives a range for the rain, then for its end, then reports drying', () => {
    const before = forecastAt(weather, start - 145)
    expect(before).toEqual({ phase: 'rain-risk', earliest: 125, latest: 185 })
    const during = forecastAt(weather, end - 145)
    expect(during).toEqual({ phase: 'raining', light: false, earliest: 115, latest: 155 })
    expect(forecastAt(weather, end)).toEqual({ phase: 'drying' })
    expect(forecastAt(weather, end + DRYING_TIME)).toEqual({ phase: 'dry' })
  })

  it('is exact shortly before a change', () => {
    const exact = { earliest: EXACT_FROM, latest: EXACT_FROM }
    expect(forecastAt(weather, start - EXACT_FROM)).toEqual({ phase: 'rain-expected', ...exact })
    expect(forecastAt(weather, end - EXACT_FROM)).toEqual({ phase: 'raining', light: false, ...exact })
  })

  it('looks the same for heavy rain, light rain and a false alarm until it is exact', () => {
    const light: Weather = { ...weather, shower: { ...SHOWER, peak: 0.4 } }
    const falseAlarm: Weather = { ...weather, shower: null }
    for (let now = 0; now < start - EXACT_FROM; now++) {
      expect(forecastAt(light, now)).toEqual(forecastAt(weather, now))
      expect(forecastAt(falseAlarm, now)).toEqual(forecastAt(weather, now))
    }
    expect(forecastAt(falseAlarm, start - EXACT_FROM)).toEqual({ phase: 'missed' })
    expect(forecastAt(falseAlarm, start + 1000)).toEqual({ phase: 'missed' })
    expect(forecastAt(light, start - 1)).toEqual(forecastAt(weather, start - 1))
    expect(forecastAt(light, start)).toMatchObject({ phase: 'raining', light: true })
  })

  it('never mentions rain in a dry race', () => {
    const dry: Weather = { ...weather, shower: null, rainDue: null }
    for (const now of [0, start, end]) expect(forecastAt(dry, now)).toEqual({ phase: 'no-rain' })
  })

  it('always contains the real time, and never widens', () => {
    for (let seed = 0; seed < 30; seed++) {
      const random = createWeather(seed)
      if (random.shower === null) continue
      const rainStart = random.shower.start
      const rainEnd = rainStart + random.shower.duration
      let previous = { phase: '', from: 0, to: Infinity }
      for (let now = 0; now < rainEnd; now++) {
        const forecast = forecastAt(random, now)
        if (!('earliest' in forecast)) throw new Error('Expected a time range')
        const phase = forecast.phase === 'raining' ? 'raining' : 'before'
        const from = now + forecast.earliest
        const to = now + forecast.latest
        const real = phase === 'raining' ? rainEnd : rainStart
        expect(from).toBeLessThanOrEqual(real + 1e-9)
        expect(to).toBeGreaterThanOrEqual(real - 1e-9)
        if (phase === previous.phase) {
          expect(from).toBeGreaterThanOrEqual(previous.from - 1e-9)
          expect(to).toBeLessThanOrEqual(previous.to + 1e-9)
        }
        previous = { phase, from, to }
      }
    }
  })
})

describe('tires in the wet', () => {
  it('favours dry compounds on a dry track and intermediates on a wet one', () => {
    const inter = freshTires('inter')
    for (const compound of ['soft', 'medium', 'hard'] as const) {
      const dry = freshTires(compound)
      expect(tireGrip(dry, 0)).toBeGreaterThan(tireGrip(inter, 0))
      expect(tireGrip(dry, 1)).toBeLessThan(tireGrip(inter, 1))
      expect(tireGrip(dry, 0.5)).toBeLessThan(tireGrip(dry, 0.1))
    }
  })

  it('reaches the rated wet grip at full wetness', () => {
    const warm = { ...freshTires('inter'), temperature: 95 }
    expect(tireGrip(warm, 1)).toBeCloseTo(COMPOUNDS.inter.wetGrip)
  })
})

describe('strategy', () => {
  const switchToInters = { 5: 'inter', 11: 'hard' } as const

  it('rewards stopping for intermediates in the shower', () => {
    const stayOut = raceTime('hard', {}, SHOWER)
    expect(raceTime('hard', switchToInters, SHOWER)).toBeLessThan(stayOut - 10)
  })

  it('only rewards it in light rain if the track gets wet enough', () => {
    const gain = (peak: number) => {
      const shower = { ...SHOWER, peak }
      // Softs need a stop anyway, as any tires do in a full race.
      const stayOut = raceTime('soft', { 7: 'hard' }, shower)
      return stayOut - raceTime('soft', { 5: 'inter', 10: 'hard' }, shower)
    }
    expect(gain(LIGHT_PEAK_RANGE[0])).toBeLessThan(0)
    expect(gain(LIGHT_PEAK_RANGE[1])).toBeGreaterThan(0)
  })

  it('makes the same stops a loss in a dry race', () => {
    expect(raceTime('hard', switchToInters, null)).toBeGreaterThan(raceTime('hard', {}, null))
  })
})

describe('race clock', () => {
  it('keeps running in the pits', () => {
    const sim = createSimulation(configWith('medium', SHOWER))
    sim.requestBox('inter')
    while (sim.getState().pitTimeLeft === 0) sim.advance(FIXED_STEP)
    const before = sim.getState().raceTime
    const after = sim.advance(10)
    expect(after.pitTimeLeft).toBeGreaterThan(0)
    expect(after.raceTime - before).toBeCloseTo(10, 1)
  })

  it('goes back to a dry track before the same shower on reset', () => {
    const config = configWith('medium', SHOWER)
    const sim = createSimulation(config)
    expect(wetnessAt(SHOWER, sim.advance(start + WETTING_TIME).raceTime)).toBeGreaterThan(0.9)
    expect(sim.reset()).toEqual(initialState(config))
    expect(sim.getState().raceTime).toBe(0)
  })

  it('gives the same wet race at 20x as at 1x', () => {
    const run = (framesPerSecond: number) => {
      const sim = createSimulation(configWith('medium', SHOWER))
      // Half a step extra keeps rounding from deciding whether the last step runs.
      sim.advance(FIXED_STEP / 2)
      for (let i = 0; i < 480 * framesPerSecond; i++) sim.advance(1 / framesPerSecond)
      return sim.getState()
    }
    expect(run(60 / 20)).toEqual(run(60))
  })
})
