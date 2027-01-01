/** The range of gaps a chart shows, in seconds, and the gaps it marks. */
export interface GapScale {
  readonly min: number
  readonly max: number
  /** Round gaps, without zero. */
  readonly ticks: readonly number[]
}

/** Shown either side of zero at least, so that tiny gaps don't look dramatic. In seconds. */
const MIN_REACH = 5
/** Room left beyond the biggest gaps, as a share of them. */
const PADDING = 0.08
/** The most steps between ticks that fit on a phone. */
const MAX_STEPS = 7.5

/** Fits all the gaps, with zero always in view. */
export function gapScale(gaps: readonly number[]): GapScale {
  const min = Math.min(-MIN_REACH, Math.min(...gaps) * (1 + PADDING))
  const max = Math.max(MIN_REACH, Math.max(...gaps) * (1 + PADDING))
  const step = roundStep((max - min) / MAX_STEPS)
  const ticks: number[] = []
  for (let i = Math.ceil(min / step); i * step <= max; i++) if (i !== 0) ticks.push(i * step)
  return { min, max, ticks }
}

/** The smallest of 5, 10, 20, 50, 100, 200, 500 and so on that is at least `size`. */
function roundStep(size: number): number {
  for (let unit = 1; ; unit *= 10) {
    for (const step of [unit, 2 * unit, 5 * unit]) if (step >= MIN_REACH && step >= size) return step
  }
}

/**
 * Moves labels apart until they are `spacing` from each other, keeping their order and
 * staying between `min` and `max`. Level labels keep the order they came in.
 */
export function spreadLabels(
  positions: readonly number[],
  spacing: number,
  min: number,
  max: number,
): number[] {
  const order = positions.map((_, i) => i).sort((a, b) => positions[a] - positions[b])
  const spread = [...positions]
  let lowest = min
  for (const i of order) {
    spread[i] = Math.max(spread[i], lowest)
    lowest = spread[i] + spacing
  }
  let highest = max
  for (const i of order.reverse()) {
    spread[i] = Math.min(spread[i], highest)
    highest = spread[i] - spacing
  }
  return spread
}
