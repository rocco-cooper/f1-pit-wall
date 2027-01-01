import { formatLapTime } from './format'

/** How a finished race compares with the fastest plan for it. Times are in seconds. */
export function describeBest(time: number, best: number, hindsight: boolean): string {
  const off = (time - best).toFixed(2)
  if (Number(off) <= 0) return `You drove the fastest plan: ${formatLapTime(time)}.`
  return `Fastest plan${hindsight ? ', with hindsight' : ''}: ${formatLapTime(best)}. You were ${off} s off.`
}
