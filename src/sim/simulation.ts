import { burnFuel, computeCornerLimits, nextSpeed, speedLimitAt, type CarSpec } from './car'
import { extendTrace, NEW_TRACE, type GhostLap, type LapTrace } from './ghost'
import { nextBrakeTemp, nextTireTemp, STARTING_BRAKE_TEMP, type ThermalLoad } from './thermal'
import { freshTires, tireGrip, wearTires, type TireCompound, type TireState } from './tires'
import { sampleAt, type Track } from './track'
import { wetnessAt, type Shower } from './weather'

/** One completed lap. */
export interface LapRecord {
  readonly lap: number
  /** Seconds */
  readonly time: number
  /** Compound the lap was finished on. */
  readonly compound: TireCompound
  /** Tire wear at the end of the lap, before any tire change. */
  readonly wear: number
  /** Whether `time` includes a pit stop. */
  readonly includesStop: boolean
  readonly trace: LapTrace
}

/** Everything that changes while the simulation runs. Never mutated in place. */
export interface SimState {
  /** Seconds since the race began. */
  readonly raceTime: number
  /** Current lap, starting at 1. */
  readonly lap: number
  /** Seconds since the current lap began, including time in the pits. */
  readonly lapTime: number
  /** Seconds taken by the last completed lap, or null during lap 1. */
  readonly lastLapTime: number | null
  /** Completed laps, oldest first. */
  readonly laps: readonly LapRecord[]
  /** Recording of the current lap so far. */
  readonly trace: LapTrace
  /** Recording of the fastest completed lap, or null during lap 1. */
  readonly fastestLap: GhostLap | null
  /** Metres past the start line, in [0, track length). */
  readonly distance: number
  /** m/s */
  readonly speed: number
  readonly tires: TireState
  /** °C */
  readonly brakeTemp: number
  /** kg */
  readonly fuel: number
  /** Compound to fit at the end of this lap, or null to stay out. */
  readonly boxRequest: TireCompound | null
  /** Seconds left in the pit lane, or 0 when on track. */
  readonly pitTimeLeft: number
  /** Whether the current lap includes a pit stop. */
  readonly stoppedThisLap: boolean
  /** Whether the last lap is completed. Nothing changes after that until a reset. */
  readonly finished: boolean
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
  /** kg */
  readonly startingFuel: number
  /** Race length in laps, a whole number. */
  readonly raceLaps: number
  /** The rain during the race, or null for a dry race. */
  readonly shower: Shower | null
}

export interface Simulation {
  readonly config: SimConfig
  getState(): SimState
  /** Moves simulated time forward by `seconds`, up to the finish, and returns the new state. */
  advance(seconds: number): SimState
  /** Pits at the end of this lap. Call again to change the compound. Ignored on the final lap. */
  requestBox(compound: TireCompound): SimState
  cancelBox(): SimState
  /** Changes the tires on the grid, for this race and after a reset. Ignored once it has begun. */
  setStartingTires(compound: TireCompound): SimState
  /** Puts the car back on the start line, at rest, on lap 1 with new starting tires and full fuel. */
  reset(): SimState
}

/** Physics always runs at this step, so results don't depend on frame rate. */
export const FIXED_STEP = 1 / 240

export function initialState(config: SimConfig): SimState {
  return {
    raceTime: 0,
    lap: 1,
    lapTime: 0,
    lastLapTime: null,
    laps: [],
    trace: NEW_TRACE,
    fastestLap: null,
    distance: 0,
    speed: 0,
    tires: freshTires(config.startingCompound),
    brakeTemp: STARTING_BRAKE_TEMP,
    fuel: config.startingFuel,
    boxRequest: null,
    pitTimeLeft: 0,
    stoppedThisLap: false,
    finished: false,
  }
}

/** Starts on the grid, or carries on `from` a state of an earlier race with the same config. */
export function createSimulation(config: SimConfig, from = initialState(config)): Simulation {
  if (!Number.isInteger(config.raceLaps) || config.raceLaps < 1) {
    throw new Error('A race needs a whole number of laps, at least 1')
  }
  const cornerLimits = computeCornerLimits(config.track, config.car)
  let startingConfig = config
  let state = from
  let pending = 0

  return {
    config,
    getState: () => state,
    advance(seconds) {
      pending += seconds
      while (pending >= FIXED_STEP && !state.finished) {
        const { raceTime } = state
        state = {
          ...step(state, config, cornerLimits, FIXED_STEP),
          raceTime: raceTime + FIXED_STEP,
        }
        pending -= FIXED_STEP
      }
      return state
    },
    requestBox(compound) {
      if (state.lap === config.raceLaps) return state
      state = { ...state, boxRequest: compound }
      return state
    },
    cancelBox() {
      state = { ...state, boxRequest: null }
      return state
    },
    setStartingTires(compound) {
      if (state.raceTime > 0) return state
      startingConfig = { ...config, startingCompound: compound }
      state = initialState(startingConfig)
      return state
    },
    reset() {
      state = initialState(startingConfig)
      pending = 0
      return state
    },
  }
}

const PARKED: ThermalLoad = { brakingWork: 0, corneringWork: 0, speed: 0 }

function step(
  state: SimState,
  config: SimConfig,
  cornerLimits: readonly number[],
  dt: number,
): SimState {
  if (state.pitTimeLeft === 0) return drive(state, config, cornerLimits, dt)

  // The new tires stay at blanket temperature, but the brakes cool.
  const waited = Math.min(state.pitTimeLeft, dt)
  const brakeTemp = nextBrakeTemp(state.brakeTemp, PARKED, waited)
  const lapTime = state.lapTime + waited
  if (state.pitTimeLeft > dt) {
    return { ...state, lapTime, brakeTemp, pitTimeLeft: state.pitTimeLeft - dt }
  }
  // The stop ends partway through this step. Drive for the rest of it.
  const released: SimState = {
    ...state,
    lapTime,
    brakeTemp,
    pitTimeLeft: 0,
    speed: config.pit.exitSpeed,
  }
  return drive(released, config, cornerLimits, dt - waited)
}

function drive(
  state: SimState,
  { track, car, pit, shower, raceLaps }: SimConfig,
  cornerLimits: readonly number[],
  dt: number,
): SimState {
  const grip = tireGrip(state.tires, wetnessAt(shower, state.raceTime))
  const ahead = state.distance + state.speed * dt
  const limit = speedLimitAt(track, car, cornerLimits, grip, ahead)
  const speed = nextSpeed(state.speed, limit, state.fuel, car, dt)
  const travelled = ((state.speed + speed) / 2) * dt
  const distance = state.distance + travelled

  const curvature = sampleAt(track, track.curvature, state.distance)
  const load: ThermalLoad = {
    brakingWork: Math.max(0, (state.speed ** 2 - speed ** 2) / 2),
    corneringWork: speed ** 2 * curvature * travelled,
    speed,
  }
  const lapTime = state.lapTime + dt
  const trace = extendTrace(state.trace, track, state, { distance, lapTime })
  const moved: SimState = {
    ...state,
    speed,
    distance,
    lapTime,
    trace,
    tires: {
      ...wearTires(state.tires, travelled, track.wear),
      temperature: nextTireTemp(state.tires.temperature, load, dt),
    },
    brakeTemp: nextBrakeTemp(state.brakeTemp, load, dt),
    fuel: burnFuel(state.fuel, car, travelled),
  }
  if (distance < track.length) return moved

  // Split the step at the line, so lap times are finer than one step.
  const beforeLine = ((track.length - state.distance) / travelled) * dt
  const afterLine = dt - beforeLine
  const completed: LapRecord = {
    lap: state.lap,
    time: state.lapTime + beforeLine,
    compound: moved.tires.compound,
    wear: moved.tires.wear,
    includesStop: state.stoppedThisLap,
    trace,
  }
  const isFastest = state.fastestLap === null || completed.time < state.fastestLap.time
  const newLap: SimState = {
    ...moved,
    lap: state.lap + 1,
    lapTime: afterLine,
    lastLapTime: completed.time,
    laps: [...state.laps, completed],
    trace: NEW_TRACE,
    fastestLap: isFastest ? completed : state.fastestLap,
    stoppedThisLap: false,
    distance: distance - track.length,
  }
  if (state.lap === raceLaps) {
    // The car stops on the line, and the clock keeps the final lap's time.
    return {
      ...newLap,
      lap: state.lap,
      lapTime: completed.time,
      distance: 0,
      speed: 0,
      finished: true,
    }
  }
  if (state.boxRequest === null) return newLap

  // There is no pit lane on the map: the car waits on the line, so the whole
  // stop counts towards the lap that follows.
  return {
    ...newLap,
    trace: [pit.laneTime],
    distance: 0,
    speed: 0,
    tires: freshTires(state.boxRequest),
    boxRequest: null,
    pitTimeLeft: pit.laneTime - afterLine,
    stoppedThisLap: true,
  }
}
