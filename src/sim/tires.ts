import { BLANKET_TEMP, tempGrip } from './thermal'

export type TireCompound = 'soft' | 'medium' | 'hard'

export interface CompoundSpec {
  /** Grip when new, relative to the car's rated limits. */
  readonly baseGrip: number
  /** Share of the tire's life used per kilometre. */
  readonly wearPerKm: number
}

export const COMPOUNDS: Readonly<Record<TireCompound, CompoundSpec>> = {
  soft: { baseGrip: 1.08, wearPerKm: 0.02 },
  medium: { baseGrip: 1, wearPerKm: 0.0125 },
  hard: { baseGrip: 0.94, wearPerKm: 0.0075 },
}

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

/** Tires after covering `metres`. Wear stops at 1. */
export function wearTires(tires: TireState, metres: number): TireState {
  const added = (COMPOUNDS[tires.compound].wearPerKm * metres) / 1000
  return { ...tires, wear: Math.min(1, tires.wear + added) }
}

/** Multiplier on the car's cornering and braking. */
export function tireGrip({ compound, wear, temperature }: TireState): number {
  return COMPOUNDS[compound].baseGrip * (1 - GRIP_LOSS_WHEN_WORN * wear) * tempGrip(temperature)
}
