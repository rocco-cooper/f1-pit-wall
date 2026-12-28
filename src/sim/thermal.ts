/** All temperatures are in °C. */
export interface TempWindow {
  readonly min: number
  readonly max: number
}

export const AMBIENT_TEMP = 25

/** Full grip inside this window, slightly less outside it. */
export const TIRE_WINDOW: TempWindow = { min: 85, max: 105 }

/** Normal working range. Only informative: brake temperature doesn't affect braking. */
export const BRAKE_WINDOW: TempWindow = { min: 200, max: 500 }

/** New tires come out of heated blankets, still below their window. */
export const BLANKET_TEMP = 70
export const STARTING_BRAKE_TEMP = 150

interface ThermalSpec {
  /** °C gained per J/kg of work done on the car. */
  readonly heating: number
  /** Share of the gap to ambient lost per second at rest. */
  readonly stillCooling: number
  /** Extra cooling per m/s of airflow. */
  readonly airCooling: number
}

const TIRE_THERMAL: ThermalSpec = { heating: 0.0018, stillCooling: 0.008, airCooling: 0.00032 }
const BRAKE_THERMAL: ThermalSpec = { heating: 0.13, stillCooling: 0.02, airCooling: 0.0012 }

/** What the car did during one step. Work is in joules per kg of car. */
export interface ThermalLoad {
  readonly brakingWork: number
  readonly corneringWork: number
  /** m/s */
  readonly speed: number
}

/** Tires heat up from both braking and cornering. */
export function nextTireTemp(temp: number, load: ThermalLoad, dt: number): number {
  return nextTemp(temp, load.brakingWork + load.corneringWork, load.speed, dt, TIRE_THERMAL)
}

/** Brakes heat up from braking alone. */
export function nextBrakeTemp(temp: number, load: ThermalLoad, dt: number): number {
  return nextTemp(temp, load.brakingWork, load.speed, dt, BRAKE_THERMAL)
}

function nextTemp(temp: number, work: number, speed: number, dt: number, spec: ThermalSpec) {
  const cooling = (spec.stillCooling + spec.airCooling * speed) * (temp - AMBIENT_TEMP)
  return temp + spec.heating * work - cooling * dt
}

const GRIP_LOSS_PER_DEGREE = 0.002
const MAX_TEMP_GRIP_LOSS = 0.08

/** Grip multiplier for a tire temperature: 1 in the window, lower outside it. */
export function tempGrip(temp: number): number {
  const degreesOutside = Math.max(TIRE_WINDOW.min - temp, temp - TIRE_WINDOW.max, 0)
  return 1 - Math.min(MAX_TEMP_GRIP_LOSS, GRIP_LOSS_PER_DEGREE * degreesOutside)
}
