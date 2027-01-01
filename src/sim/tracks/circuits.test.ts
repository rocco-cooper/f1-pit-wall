import { describe, expect, it } from 'vitest'
import { computeCornerLimits, DEFAULT_CAR } from '../car'
import { fromLatLng, toLatLng } from '../geo'
import { totalTime } from '../result'
import { DEFAULT_RIVALS, driveStrategy } from '../rivals'
import { createSimulation, FIXED_STEP, type SimConfig, type SimState } from '../simulation'
import { freshTires } from '../tires'
import { CIRCUITS, circuitById, type Circuit } from './circuits'
import { MONACO_TRACE } from './monaco'
import { SPA_TRACE } from './spa'

const configFor = ({ track, pit, raceLaps }: Circuit): SimConfig => ({
  track,
  car: DEFAULT_CAR,
  pit,
  startingCompound: 'medium',
  startingFuel: 100,
  raceLaps,
  shower: null,
})

const METRES_PER_DEGREE = 111_195

/** Metres from a point to the nearest place on a closed line, both as [lng, lat]. */
function distanceTo(line: readonly (readonly [number, number])[], [lng, lat]: readonly [number, number]) {
  const shrink = Math.cos((lat * Math.PI) / 180)
  const local = line.map(([x, y]) => [
    (x - lng) * shrink * METRES_PER_DEGREE,
    (y - lat) * METRES_PER_DEGREE,
  ])
  return Math.min(
    ...local.map(([ax, ay], i) => {
      const [bx, by] = local[(i + 1) % local.length]
      const [dx, dy] = [bx - ax, by - ay]
      const along = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)))
      return Math.hypot(ax + dx * along, ay + dy * along)
    }),
  )
}

it('has one circuit for each id, starting with Madera', () => {
  expect(CIRCUITS.map(({ id }) => id)).toEqual(['madera', 'monaco', 'spa'])
  for (const circuit of CIRCUITS) expect(circuitById(circuit.id)).toBe(circuit)
  expect(circuitById('toString')).toBeNull()
})

it('gives Madera the race it always had, and no place on Earth', () => {
  const { track, pit, raceLaps } = circuitById('madera')!
  expect({ pit, raceLaps, length: track.length, wear: track.wear }).toEqual({
    pit: { laneTime: 20, exitSpeed: 80 / 3.6 },
    raceLaps: 20,
    length: 5200,
    wear: { soft: 1, medium: 1, hard: 1, inter: 1 },
  })
  expect(toLatLng(track, track.points[0])).toBeNull()
  expect(fromLatLng(track, { lat: 0, lng: 0 })).toBeNull()
})

describe.each([
  {
    id: 'monaco',
    trace: MONACO_TRACE,
    length: 3337,
    start: { lat: 43.73472, lng: 7.42125 },
    lapTime: [70, 77],
    pitLoss: 22,
  },
  {
    id: 'spa',
    trace: SPA_TRACE,
    length: 7004,
    start: { lat: 50.44425, lng: 5.96502 },
    lapTime: [105, 116],
    pitLoss: 18.4,
  },
])('$id', ({ id, trace, length, start, lapTime, pitLoss }) => {
  const circuit = circuitById(id)!
  const { track, pit } = circuit

  it('has the official length, and runs clockwise', () => {
    expect(track.length).toBe(length)
    expect(track.points.length * track.spacing).toBeCloseTo(length)
    // Positive is clockwise, with y pointing down.
    const area = track.points.reduce((sum, p, i) => {
      const next = track.points[(i + 1) % track.points.length]
      return sum + p.x * next.y - next.x * p.y
    }, 0)
    expect(area).toBeGreaterThan(0)
  })

  it('follows the real line within 3 m, from the real start', () => {
    for (const point of track.points) {
      const { lat, lng } = toLatLng(track, point)!
      expect(distanceTo(trace, [lng, lat])).toBeLessThan(3)
    }
    const line = toLatLng(track, track.points[0])!
    expect(distanceTo([[start.lng, start.lat]], [line.lng, line.lat])).toBeLessThan(10)
  })

  it('leads from the map to real places and back', () => {
    for (const point of track.points) {
      const back = fromLatLng(track, toLatLng(track, point)!)!
      expect(Math.hypot(back.x - point.x, back.y - point.y)).toBeLessThan(0.001)
    }
  })

  it('has no corner tighter than a real hairpin', () => {
    expect(1 / Math.max(...track.curvature)).toBeGreaterThan(7)
    expect(Math.min(...computeCornerLimits(track, DEFAULT_CAR))).toBeGreaterThan(45 / 3.6)
  })

  it('takes about as long as a real lap', () => {
    const sim = createSimulation({ ...configFor(circuit), raceLaps: 3 })
    const { laps } = sim.advance(1000)
    expect(laps[2].time).toBeGreaterThan(lapTime[0])
    expect(laps[2].time).toBeLessThan(lapTime[1])
  })

  it('loses about as much time in the pits as a real stop', () => {
    const config = { ...configFor(circuit), raceLaps: 3 }
    const finishLap = (from: SimState) => {
      const sim = createSimulation(config, from)
      let state = from
      while (state.lap === from.lap) state = sim.advance(FIXED_STEP)
      return state
    }
    const call = createSimulation(config).getState()
    const passing = finishLap(call)
    const sim = createSimulation(config, call)
    const stopped = finishLap(sim.requestBox('medium'))
    // The same new tires on both cars leaves only the time lost by stopping.
    const withStop = finishLap(stopped).laps[1].time
    const without = finishLap({ ...passing, tires: freshTires('medium') }).laps[1].time
    expect(withStop - without).toBeCloseTo(pitLoss, 0)
    expect(stopped.pitTimeLeft).toBeCloseTo(pit.laneTime, 1)
  })

  it('wears tires by its own profile', () => {
    const { laps } = createSimulation({ ...configFor(circuit), raceLaps: 1 }).advance(1000)
    expect(laps[0].wear).toBeCloseTo((0.0125 * track.wear.medium * length) / 1000, 3)
  })

  it('has races of about 25 minutes, in which every rival can finish', () => {
    for (const { strategy } of DEFAULT_RIVALS) {
      const minutes = totalTime(driveStrategy(configFor(circuit), strategy)) / 60
      expect(minutes).toBeGreaterThan(23)
      expect(minutes).toBeLessThan(28)
    }
  })
})
