import { DEFAULT_PIT, type PitSpec } from '../simulation'
import type { Track } from '../track'
import { monaco } from './monaco'
import { spa } from './spa'
import { testCircuit } from './testCircuit'

export type CircuitId = 'madera' | 'monaco' | 'spa'

/** A track and the race held on it. */
export interface Circuit {
  /** Names the circuit in links, so it can't change. */
  readonly id: CircuitId
  readonly track: Track
  readonly pit: PitSpec
  /** Chosen for races of about 25 minutes, which the weather is timed for. */
  readonly raceLaps: number
}

export const MADERA: Circuit = {
  id: 'madera',
  track: testCircuit,
  pit: DEFAULT_PIT,
  raceLaps: 20,
}

/** Real stops lose about 22.0 s at Monaco and 18.4 s at Spa, including getting back up to speed. */
export const CIRCUITS: readonly Circuit[] = [
  MADERA,
  { id: 'monaco', track: monaco, pit: { laneTime: 20, exitSpeed: 60 / 3.6 }, raceLaps: 20 },
  { id: 'spa', track: spa, pit: { laneTime: 16.6, exitSpeed: 80 / 3.6 }, raceLaps: 13 },
]

/** The circuit with an ID, or null if there is none. */
export function circuitById(id: string): Circuit | null {
  return CIRCUITS.find((circuit) => circuit.id === id) ?? null
}
