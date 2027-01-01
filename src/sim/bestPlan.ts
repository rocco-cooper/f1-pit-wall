import { totalTime } from './result'
import { createSimulation, FIXED_STEP, type LapRecord, type SimConfig, type SimState } from './simulation'
import { COMPOUNDS, type TireCompound } from './tires'

const ALL_COMPOUNDS = Object.keys(COMPOUNDS) as TireCompound[]
/** Metres before the line from which a stop is tried. Any point of the lap would do. */
const CALL_DISTANCE = 200
/**
 * Seconds by which a car must lead one on older tires to rule it out. Two cars don't cross the
 * line at quite the same speed and tire temperature, and this is far more than that is worth.
 */
const CLEAR_LEAD = 0.5

/**
 * The laps of the fastest race possible, knowing the weather in advance. Takes seconds, so the
 * app runs it in a worker.
 *
 * It drives many cars a lap at a time, and keeps only those that could still win:
 * - A stop leaves nothing of the race before it but the time, so only the first car to the line
 *   is worth stopping. A later start never pays: no track dries fast enough to make up for it.
 * - A car is dropped once another is clearly ahead of it on the same, fresher tires.
 */
export function bestPlan(config: SimConfig): readonly LapRecord[] {
  let cars = ALL_COMPOUNDS.map((startingCompound) =>
    createSimulation({ ...config, startingCompound }).getState(),
  )
  for (let lap = 1; lap < config.raceLaps; lap++) {
    const calls = cars.map((car) =>
      driveWhile(config, car, ({ distance }) => distance < config.track.length - CALL_DISTANCE),
    )
    const onLap = (state: SimState) => state.lap === lap
    const stayedOut = calls.map((call) => driveWhile(config, call, onLap))
    const leader = calls[stayedOut.indexOf(fastest(stayedOut))]
    const stopped = ALL_COMPOUNDS.map((compound) => driveWhile(config, leader, onLap, compound))
    cars = [...stayedOut.filter((car) => !isBeaten(car, stayedOut)), ...stopped]
  }
  return fastest(cars.map((car) => driveWhile(config, car, ({ finished }) => !finished))).laps
}

/** Drives on from a state for as long as `condition` holds, stopping for `box` if it's given. */
function driveWhile(
  config: SimConfig,
  from: SimState,
  condition: (state: SimState) => boolean,
  box?: TireCompound,
): SimState {
  const sim = createSimulation(config, from)
  let state = box === undefined ? from : sim.requestBox(box)
  while (condition(state)) state = sim.advance(FIXED_STEP)
  return state
}

function fastest(cars: readonly SimState[]): SimState {
  return cars.reduce((best, car) => (totalTime(car.laps) < totalTime(best.laps) ? car : best))
}

/** Whether another car that has just crossed the line makes this one pointless to follow. */
function isBeaten(car: SimState, others: readonly SimState[]): boolean {
  return others.some(
    ({ tires, laps }) =>
      tires.compound === car.tires.compound &&
      tires.wear <= car.tires.wear &&
      totalTime(laps) <= totalTime(car.laps) - CLEAR_LEAD,
  )
}
