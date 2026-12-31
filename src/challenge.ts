import { toMs } from './format'

/** How a finished race compares with the time it set out to beat. */
export interface Comparison {
  readonly result: 'beaten' | 'missed' | 'matched'
  /** Seconds between the two times. */
  readonly margin: number
}

/** Compares two times in seconds, to the thousandth that's shown on screen. */
export function compareTimes(time: number, target: number): Comparison {
  const difference = toMs(time) - toMs(target)
  const result = difference === 0 ? 'matched' : difference < 0 ? 'beaten' : 'missed'
  return { result, margin: Math.abs(difference) / 1000 }
}
