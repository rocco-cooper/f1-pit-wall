import { BLANKET_TEMP, tempGrip } from './thermal'

export type TireCompound = 'soft' | 'medium' | 'hard' | 'inter'

export interface CompoundSpec {
  /** Grip when new on a dry track, relative to the car's rated limits. */
  readonly baseGrip: number
  /** The same on a fully wet track. */
  readonly wetGrip: number
  /** Share of the tire's life used per kilometre. */
  readonly wearPerKm: number
}

export const COMPOUNDS: Readonly<Record<TireCompound, CompoundSpec>> = {
  soft: { baseGrip: 1.08, wetGrip: 0.47, wearPerKm: 0.02 },
  medium: { baseGrip: 1, wetGrip: 0.45, wearPerKm: 0.0125 },
  hard: { baseGrip: 0.94, wetGrip: 0.43, wearPerKm: 0.0075 },
  inter: { baseGrip: 0.78, wetGrip: 0.8, wearPerKm: 0.01 },
}

/** How fast a track wears each compound, as a multiple of the usual rate. */
export type WearProfile = Readonly<Record<TireCompound, number>>

export const NORMAL_WEAR: WearProfile = { soft: 1, medium: 1, hard: 1, inter: 1 }

/** Share of base grip lost once a tire is fully worn. */
export const GRIP_LOSS_WHEN_WORN = 0.4

export interface TireState {
  readonly compound: TireCompound
  /** 0 is new, 1 is fully worn. */
  readonly wear: number
  /** °C */
  readonly temperature: number
}

export function freshTires(compound: TireCompound): TireState {
  return { compound, wear: 0, temperature: BLANKET_TEMP }
}

/** Tires after covering `metres` of a track. Wear stops at 1. */
export function wearTires(tires: TireState, metres: number, profile = NORMAL_WEAR): TireState {
  const { compound } = tires
  const added = (COMPOUNDS[compound].wearPerKm * profile[compound] * metres) / 1000
  return { ...tires, wear: Math.min(1, tires.wear + added) }
}

/** Multiplier on the car's cornering and braking. `wetness` is 0 (dry) to 1 (fully wet). */
export function tireGrip({ compound, wear, temperature }: TireState, wetness: number): number {
  const { baseGrip, wetGrip } = COMPOUNDS[compound]
  const newGrip = baseGrip + (wetGrip - baseGrip) * wetness
  return newGrip * (1 - GRIP_LOSS_WHEN_WORN * wear) * tempGrip(temperature)
}
