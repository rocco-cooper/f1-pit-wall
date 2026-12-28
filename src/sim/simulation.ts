import { computeCornerLimits, nextSpeed, type CarSpec } from './car'
import { freshTires, tireGrip, wearTires, type TireCompound, type TireState } from './tires'
import type { Track } from './track'

/** Everything that changes while the simulation runs. Never mutated in place. */
export interface SimState {
  /** Current lap, starting at 1. */
  readonly lap: number
  /** Seconds since the current lap began, including time in the pits. */
  readonly lapTime: number
  /** Seconds taken by the last completed lap, or null during lap 1. */
  readonly lastLapTime: number | null
  /** Metres past the start line, in [0, track length). */
  readonly distance: number
  /** m/s */
  readonly speed: number
  readonly tires: TireState
  /** Compound to fit at the end of this lap, or null to stay out. */
  readonly boxRequest: TireCompound | null
  /** Seconds left in the pit lane, or 0 when on track. */
  readonly pitTimeLeft: number
}

export interface PitSpec {
  /** Seconds spent in the pit lane, including the tire change. */
  readonly laneTime: number
  /** Speed when rejoining the track, m/s. */
  readonly exitSpeed: number
}

export const DEFAULT_PIT: PitSpec = {
  laneTime: 20,
  exitSpeed: 80 / 3.6,
}

export interface SimConfig {
  readonly track: Track
  readonly car: CarSpec
  readonly pit: PitSpec
  readonly startingCompound: TireCompound
}

export interface Simulation {
  readonly config: SimConfig
  getState(): SimState
  /** Moves simulated time forward by `seconds` and returns the new state. */
  advance(seconds: number): SimState
  /** Pits at the end of this lap. Call again to change the compound. */
  requestBox(compound: TireCompound): SimState
  cancelBox(): SimState
  /** Puts the car back on the start line, at rest, on lap 1 with new starting tires. */
  reset(): SimState
}

/** Physics always runs at this step, so results don't depend on frame rate. */
export const FIXED_STEP = 1 / 240

export function initialState(config: SimConfig): SimState {
  return {
    lap: 1,
    lapTime: 0,
    lastLapTime: null,
    distance: 0,
    speed: 0,
    tires: freshTires(config.startingCompound),
    boxRequest: null,
    pitTimeLeft: 0,
  }
}

export function createSimulation(config: SimConfig): Simulation {
  const cornerLimits = computeCornerLimits(config.track, config.car)
  let state = initialState(config)
  let pending = 0

  return {
    config,
    getState: () => state,
    advance(seconds) {
      pending += seconds
      while (pending >= FIXED_STEP) {
        state = step(state, config, cornerLimits, FIXED_STEP)
        pending -= FIXED_STEP
      }
      return state
    },
    requestBox(compound) {
      state = { ...state, boxRequest: compound }
      return state
    },
    cancelBox() {
      state = { ...state, boxRequest: null }
      return state
    },
    reset() {
      state = initialState(config)
      pending = 0
      return state
    },
  }
}

function step(
  state: SimState,
  config: SimConfig,
  cornerLimits: readonly number[],
  dt: number,
): SimState {
  if (state.pitTimeLeft === 0) return drive(state, config, cornerLimits, dt)

  if (state.pitTimeLeft > dt) {
    return { ...state, lapTime: state.lapTime + dt, pitTimeLeft: state.pitTimeLeft - dt }
  }
  // The stop ends partway through this step. Drive for the rest of it.
  const released: SimState = {
    ...state,
    lapTime: state.lapTime + state.pitTimeLeft,
    pitTimeLeft: 0,
    speed: config.pit.exitSpeed,
  }
  return drive(released, config, cornerLimits, dt - state.pitTimeLeft)
}

function drive(
  state: SimState,
  { track, car, pit }: SimConfig,
  cornerLimits: readonly number[],
  dt: number,
): SimState {
  const grip = tireGrip(state.tires)
  const speed = nextSpeed(state.speed, state.distance, dt, track, car, cornerLimits, grip)
  const travelled = ((state.speed + speed) / 2) * dt
  const distance = state.distance + travelled
  const tires = wearTires(state.tires, travelled)

  if (distance < track.length) {
    return { ...state, speed, distance, tires, lapTime: state.lapTime + dt }
  }

  // Split the step at the line, so lap times are finer than one step.
  const beforeLine = ((track.length - state.distance) / travelled) * dt
  const afterLine = dt - beforeLine
  const newLap: SimState = {
    ...state,
    lap: state.lap + 1,
    lapTime: afterLine,
    lastLapTime: state.lapTime + beforeLine,
    distance: distance - track.length,
    speed,
    tires,
  }
  if (state.boxRequest === null) return newLap

  // There is no pit lane on the map: the car waits on the line, so the whole
  // stop counts towards the lap that follows.
  return {
    ...newLap,
    distance: 0,
    speed: 0,
    tires: freshTires(state.boxRequest),
    boxRequest: null,
    pitTimeLeft: pit.laneTime - afterLine,
  }
}
