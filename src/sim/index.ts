export { bestPlan } from './bestPlan'
export { DEFAULT_CAR, type CarSpec } from './car'
export { biggestSwing, gapsByLap, timeLost, wetLaps, type Swing, type TimeLost } from './debrief'
export { fromLatLng, toLatLng, type LatLng } from './geo'
export { gapToGhost, ghostDistance, type GhostLap } from './ghost'
export { DEFAULT_RIVALS, driveStrategy, planStrategy, type RaceStrategy, type RivalSpec } from './rivals'
export { stintsOf, totalTime, type Stint } from './result'
export {
  createSimulation,
  DEFAULT_PIT,
  type LapRecord,
  type PitSpec,
  type SimConfig,
  type SimState,
  type Simulation,
} from './simulation'
export { rivalDistance, standingsAt, type RivalRace, type Standing } from './standings'
export { BRAKE_WINDOW, TIRE_WINDOW, type TempWindow } from './thermal'
export { COMPOUNDS, type CompoundSpec, type TireCompound, type TireState } from './tires'
export { buildTrack, pointAt, type Track, type TrackDefinition, type Vec2 } from './track'
export { createWeather, forecastAt, wetnessAt, type Forecast, type Shower, type Weather } from './weather'
export { circuitById, CIRCUITS, MADERA, type Circuit, type CircuitId } from './tracks/circuits'
export { testCircuit } from './tracks/testCircuit'
