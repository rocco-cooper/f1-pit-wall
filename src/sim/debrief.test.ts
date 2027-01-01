import { describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from './car'
import { biggestSwing, gapsByLap, timeLost, wetLaps } from './debrief'
import { totalTime, type Stint } from './result'
import { DEFAULT_RIVALS, driveStrategy, planStrategy } from './rivals'
import { createSimulation, DEFAULT_PIT, FIXED_STEP, type LapRecord, type SimConfig } from './simulation'
import { standingsAt } from './standings'
import type { TireCompound } from './tires'
import { testCircuit } from './tracks/testCircuit'
import { createWeather } from './weather'

/** Laps with these times. A stop adds `LANE` to the lap it's given for. */
const LANE = 20
const laps = (times: number[], stops: number[] = [], compounds: TireCompound[] = []): LapRecord[] =>
  times.map((time, i) => ({
    lap: i + 1,
    time: stops.includes(i + 1) ? time + LANE : time,
    compound: compounds[i] ?? 'medium',
    wear: 0,
    includesStop: stops.includes(i + 1),
    trace: [],
  }))

describe('wet laps', () => {
  it('are those that start or end on a wet track', () => {
    // Rain from 150 s to 160 s wets the track by 11%, which takes 27 s to dry.
    const shower = { start: 150, duration: 10, peak: 1 }
    expect(wetLaps(laps([100, 80, 100, 100]), shower)).toEqual([false, true, true, false])
  })

  it('never happen without a shower', () => {
    expect(wetLaps(laps([100, 100]), null)).toEqual([false, false])
  })
})

describe('time lost', () => {
  it('is split into pit lane, wet laps and dry laps', () => {
    const mine = laps([80, 90, 82], [2, 3])
    const theirs = laps([79, 95, 80], [2])
    expect(timeLost(mine, theirs, [false, true, false], LANE)).toEqual({
      pits: 20,
      wet: -5,
      dry: 3,
      total: 18,
    })
  })

  it('cancels out when both cars stop, even on different laps', () => {
    const lost = timeLost(laps([80, 80], [1]), laps([80, 80], [2]), [false, false], LANE)
    expect(lost).toEqual({ pits: 0, wet: 0, dry: 0, total: 0 })
  })
})

describe('biggest swing', () => {
  const theirs = laps(Array(8).fill(80))

  it('finds the costliest laps in a row, at most four', () => {
    const mine = laps([81, 80, 83, 85, 80, 78, 80, 80])
    expect(biggestSwing(mine, theirs, LANE, 'loss')).toMatchObject({
      seconds: 9,
      firstLap: 1,
      lastLap: 4,
    })
    expect(biggestSwing(mine, theirs, LANE, 'gain')).toMatchObject({
      seconds: 2,
      firstLap: 6,
      lastLap: 6,
    })
    const always = biggestSwing(laps(Array(8).fill(81)), theirs, LANE, 'loss')
    expect(always).toMatchObject({ seconds: 4, firstLap: 1, lastLap: 4 })
  })

  it('leaves out the pit stop itself', () => {
    const mine = laps([80, 80, 81, 80, 80, 80, 80, 80], [5])
    expect(biggestSwing(mine, theirs, LANE, 'loss')).toMatchObject({ seconds: 1, firstLap: 3 })
  })

  it('names the tires only if one car was on intermediates', () => {
    const mine = laps([80, 90, 80, 80, 80, 80, 80, 80])
    const onInters = laps(Array(8).fill(80), [], Array(8).fill('inter'))
    expect(biggestSwing(mine, onInters, LANE, 'loss')?.tires).toEqual({
      mine: 'medium',
      theirs: 'inter',
    })
    expect(biggestSwing(mine, theirs, LANE, 'loss')?.tires).toBeNull()
  })

  it('is null if there was none', () => {
    expect(biggestSwing(theirs, theirs, LANE, 'loss')).toBeNull()
    expect(biggestSwing(theirs, theirs, LANE, 'gain')).toBeNull()
  })
})

describe('a real race', () => {
  const { shower, rainDue } = createWeather(100)
  const config: SimConfig = {
    track: testCircuit,
    car: DEFAULT_CAR,
    pit: DEFAULT_PIT,
    startingCompound: 'medium',
    startingFuel: 100,
    raceLaps: 20,
    shower,
  }
  const mine = driveStrategy(config, {
    start: 'medium',
    stopFor: ({ lap }) => (lap === 7 ? 'inter' : lap === 13 ? 'medium' : null),
  })
  const wet = wetLaps(mine, shower)

  it('adds up to the real gap against every rival', () => {
    for (const { strategy } of DEFAULT_RIVALS) {
      const theirs = driveStrategy(config, strategy, rainDue)
      const lost = timeLost(mine, theirs, wet, DEFAULT_PIT.laneTime)
      expect(lost.total).toBeCloseTo(totalTime(mine) - totalTime(theirs), 6)
      expect(lost.pits + lost.wet + lost.dry).toBeCloseTo(lost.total, 6)
      expect(lost.pits).toBeCloseTo(0, 6)
    }
  })

  it('blames a late switch to intermediates', () => {
    const theirs = driveStrategy(config, DEFAULT_RIVALS[1].strategy, rainDue)
    const swing = biggestSwing(mine, theirs, DEFAULT_PIT.laneTime, 'loss')
    expect(swing).toMatchObject({ firstLap: 5, lastLap: 8, tires: { mine: 'medium', theirs: 'inter' } })
    expect(swing?.seconds).toBeCloseTo(33.6, 1)
  })
})

describe('gaps by lap', () => {
  it('add up, and are positive behind the other car', () => {
    expect(gapsByLap(laps([81, 80, 77]), laps([80, 80, 80]))).toEqual([1, 1, -2])
  })

  it('jump on the lap after a stop, which includes its time', () => {
    expect(gapsByLap(laps([80, 80, 80], [2]), laps([80, 80, 80], [3]))).toEqual([0, LANE, 0])
  })

  const configFor = (race: number): SimConfig => ({
    track: testCircuit,
    car: DEFAULT_CAR,
    pit: DEFAULT_PIT,
    startingCompound: 'medium',
    startingFuel: 100,
    raceLaps: 20,
    shower: createWeather(race).shower,
  })
  const FRIEND: Stint[] = [
    { compound: 'medium', laps: 5 },
    { compound: 'inter', laps: 6 },
    { compound: 'medium', laps: 9 },
  ]
  const MINE: Stint[] = [
    { compound: 'medium', laps: 7 },
    { compound: 'inter', laps: 6 },
    { compound: 'medium', laps: 7 },
  ]
  const othersIn = (race: number) =>
    [...DEFAULT_RIVALS.map(({ strategy }) => strategy), planStrategy(FRIEND)].map((strategy) =>
      driveStrategy(configFor(race), strategy, createWeather(race).rainDue),
    )

  it.each([
    ['wet', 100],
    ['dry', 104],
  ])('end on the total time lost in a %s race', (_, race) => {
    const config = configFor(race)
    const mine = driveStrategy(config, planStrategy(MINE))
    const wet = wetLaps(mine, config.shower)
    for (const theirs of othersIn(race)) {
      const gaps = gapsByLap(mine, theirs)
      expect(gaps).toHaveLength(20)
      expect(gaps[19]).toBeCloseTo(timeLost(mine, theirs, wet, DEFAULT_PIT.laneTime).total, 9)
    }
  })

  it('match the live standings as the later car reaches the line', () => {
    const config = configFor(100)
    const mine = driveStrategy(config, planStrategy(MINE))
    for (const theirs of othersIn(100)) {
      const gaps = gapsByLap(mine, theirs)
      const sim = createSimulation(config)
      gaps.slice(0, -1).forEach((gap, i) => {
        // Just before the line. Past it, the standings count a stop that the gap has on the next lap.
        const later = Math.max(totalTime(mine.slice(0, i + 1)), totalTime(theirs.slice(0, i + 1)))
        let state = sim.getState()
        while (state.raceTime + 2 * FIXED_STEP < later) {
          const stop = MINE[0].laps === state.lap ? 1 : MINE[0].laps + MINE[1].laps === state.lap ? 2 : 0
          if (stop > 0 && state.boxRequest === null) sim.requestBox(MINE[stop].compound)
          state = sim.advance(FIXED_STEP)
        }
        const [first, second] = standingsAt(testCircuit, state, [{ name: 'X', laps: theirs }])
        expect(Math.abs(second.gap - first.gap - Math.abs(gap))).toBeLessThan(0.02)
        // Where the cars are level, either may be listed first.
        if (Math.abs(gap) > 0.02) expect(second.name === null).toBe(gap > 0)
      })
    }
  })

  it('are zero on every lap against the same plan', () => {
    const config = configFor(100)
    const drive = () => driveStrategy(config, planStrategy(MINE))
    expect(gapsByLap(drive(), drive())).toEqual(Array(20).fill(0))
  })
})
