/** Whole milliseconds in a time, truncated the way timing screens do. */
export function toMs(seconds: number): number {
  // The epsilon stops values like 1.001 (stored as 1.00099...) losing a millisecond.
  return Math.floor(seconds * 1000 + 1e-6)
}

/** Seconds as m:ss.mmm. */
export function formatLapTime(seconds: number): string {
  const ms = toMs(seconds)
  const minutes = Math.floor(ms / 60_000)
  const wholeSeconds = String(Math.floor(ms / 1000) % 60).padStart(2, '0')
  const millis = String(ms % 1000).padStart(3, '0')
  return `${minutes}:${wholeSeconds}.${millis}`
}

/** Whole seconds as m:ss, rounded up so it only shows 0:00 at the end. */
export function formatCountdown(seconds: number): string {
  const whole = Math.ceil(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** Precision of a time range, in seconds. */
const RANGE_STEP = 15

/** A range as m:ss–m:ss, rounded outwards so it still holds every time in it. */
export function formatCountdownRange(earliest: number, latest: number): string {
  if (earliest === latest) return formatCountdown(latest)
  const from = Math.floor(earliest / RANGE_STEP) * RANGE_STEP
  const to = Math.ceil(latest / RANGE_STEP) * RANGE_STEP
  return `${formatCountdown(from)}–${formatCountdown(to)}`
}

export function toKmh(metresPerSecond: number): number {
  return Math.round(metresPerSecond * 3.6)
}

/** Seconds with a sign: + is behind, − is ahead, and none when level. */
export function formatGap(seconds: number): string {
  const size = Math.abs(seconds).toFixed(2)
  if (size === '0.00') return size
  return `${seconds > 0 ? '+' : '−'}${size}`
}
