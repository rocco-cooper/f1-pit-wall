import type { TempWindow } from '../sim'

const LEVELS = {
  cold: { word: 'cold', color: 'text-cold' },
  optimal: { word: 'optimal', color: 'text-optimal' },
  hot: { word: 'hot', color: 'text-hot' },
}

/** Colour and wording for a temperature. The word means colour is never the only cue. */
export function describeTemp(temp: number, window: TempWindow) {
  if (temp < window.min) return LEVELS.cold
  if (temp > window.max) return LEVELS.hot
  return LEVELS.optimal
}
