import { createSimulation, type LapRecord, type SimConfig } from './simulation'
import type { TireCompound } from './tires'

/** A race planned in advance. */
export interface RaceStrategy {
  readonly start: TireCompound
  /** In order. Each stop comes at the end of its lap. */
  readonly stops: readonly { readonly lap: number; readonly compound: TireCompound }[]
}

export interface RivalSpec {
  readonly name: string
  /** The plan in a few words, as the pit wall would describe it. */
  readonly note: string
  readonly strategy: RaceStrategy
}

/** Planned around `DEFAULT_SHOWER` and a 20-lap race. */
export const DEFAULT_RIVALS: readonly RivalSpec[] = [
  {
    name: 'A',
    note: 'early inters',
    strategy: {
      start: 'medium',
      stops: [
        { lap: 4, compound: 'inter' },
        { lap: 11, compound: 'medium' },
      ],
    },
  },
  {
    name: 'B',
    note: 'soft start',
    strategy: {
      start: 'soft',
      stops: [
        { lap: 5, compound: 'inter' },
        { lap: 12, compound: 'hard' },
      ],
    },
  },
  {
    name: 'C',
    note: 'late inters',
    strategy: {
      start: 'hard',
      stops: [
        { lap: 6, compound: 'inter' },
        { lap: 11, compound: 'medium' },
      ],
    },
  },
]

/** Drives a whole race at once. Rivals don't react to anyone, so it can be done in advance. */
export function driveStrategy(config: SimConfig, strategy: RaceStrategy): readonly LapRecord[] {
  const sim = createSimulation({ ...config, startingCompound: strategy.start })
  for (const { lap, compound } of strategy.stops) {
    while (sim.getState().lap < lap) sim.advance(1)
    sim.requestBox(compound)
  }
  while (!sim.getState().finished) sim.advance(1)
  return sim.getState().laps
}
