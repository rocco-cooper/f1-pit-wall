import { NORMAL_WEAR, type WearProfile } from './tires'

/** World coordinates in metres. y points down, matching screen space. */
export interface Vec2 {
  readonly x: number
  readonly y: number
}

export interface TrackDefinition {
  readonly name: string
  /** Lap distance in metres. The layout is scaled to match it. */
  readonly length: number
  /** Closed loop in driving order, in any unit. The first point is the start line. */
  readonly controlPoints: readonly Vec2[]
  /** How fast it wears tires. Normal if left out. */
  readonly wear?: WearProfile
  /** The real place at x = 0, y = 0, if the control points are metres east and south of one. */
  readonly origin?: { readonly lat: number; readonly lng: number }
}

/** A track sampled at equal distances along its centreline. */
export interface Track {
  readonly name: string
  readonly length: number
  /** Distance between neighbouring samples, in metres. */
  readonly spacing: number
  readonly points: readonly Vec2[]
  /** Unsigned curvature (1 / corner radius) at each sample, in 1/m. */
  readonly curvature: readonly number[]
  readonly wear: WearProfile
  /** Where on Earth the track is, or null if it's made up. See `toLatLng`. */
  readonly geo: {
    readonly origin: { readonly lat: number; readonly lng: number }
    /** Map metres per real metre. Not quite 1, because the layout is scaled to its length. */
    readonly scale: number
  } | null
}

const SAMPLES_PER_SEGMENT = 60
const TARGET_SPACING = 5
/** Curvature is measured over this many samples each side, to smooth out noise. */
const CURVATURE_WINDOW = 2

export function buildTrack(definition: TrackDefinition): Track {
  const { name, length, controlPoints, wear = NORMAL_WEAR, origin } = definition
  if (controlPoints.length < 3) throw new Error('A track needs at least 3 control points')
  if (!(length > 0)) throw new Error('Track length must be positive')

  const count = Math.max(16, Math.round(length / TARGET_SPACING))
  const even = resampleLoop(sampleSpline(controlPoints), () => count)
  const scale = length / even.length
  const points = even.points.map((p) => ({ x: p.x * scale, y: p.y * scale }))

  const spacing = length / count
  const geo = origin === undefined ? null : { origin, scale }
  return { name, length, spacing, points, curvature: measureCurvature(points, spacing), wear, geo }
}

/** Evenly spaced points along a closed line, and its length. `countFor` gets the length. */
export function resampleLoop(
  line: readonly Vec2[],
  countFor: (length: number) => number,
): { points: Vec2[]; length: number } {
  const cumulative = [0]
  for (let i = 0; i < line.length; i++) {
    cumulative.push(cumulative[i] + distanceBetween(line[i], line[(i + 1) % line.length]))
  }
  const length = cumulative[line.length]
  const count = countFor(length)
  const points: Vec2[] = []
  let segment = 0
  for (let i = 0; i < count; i++) {
    const target = (i / count) * length
    while (cumulative[segment + 1] <= target) segment++
    const t = (target - cumulative[segment]) / (cumulative[segment + 1] - cumulative[segment])
    points.push(lerpPoint(line[segment], line[(segment + 1) % line.length], t))
  }
  return { points, length }
}

/** Position on the centreline at a distance from the start line. Wraps around the lap. */
export function pointAt(track: Track, distance: number): Vec2 {
  const { index, next, t } = locate(track, distance)
  return lerpPoint(track.points[index], track.points[next], t)
}

/** Interpolates any per-sample channel (speed, grip, ...) at a distance. */
export function sampleAt(track: Track, values: readonly number[], distance: number): number {
  const { index, next, t } = locate(track, distance)
  return values[index] + (values[next] - values[index]) * t
}

function locate(track: Track, distance: number) {
  const count = track.points.length
  const wrapped = ((distance % track.length) + track.length) % track.length
  const position = wrapped / track.spacing
  const whole = Math.floor(position)
  return { index: whole % count, next: (whole + 1) % count, t: position - whole }
}

/** Uniform Catmull-Rom spline through every control point, closed. */
function sampleSpline(control: readonly Vec2[]): Vec2[] {
  const n = control.length
  const out: Vec2[] = []
  for (let i = 0; i < n; i++) {
    const p0 = control[(i - 1 + n) % n]
    const p1 = control[i]
    const p2 = control[(i + 1) % n]
    const p3 = control[(i + 2) % n]
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      const t = j / SAMPLES_PER_SEGMENT
      out.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
      })
    }
  }
  return out
}

function catmullRom(a: number, b: number, c: number, d: number, t: number): number {
  return (
    0.5 *
    (2 * b +
      (c - a) * t +
      (2 * a - 5 * b + 4 * c - d) * t * t +
      (3 * b - a - 3 * c + d) * t * t * t)
  )
}

function measureCurvature(points: readonly Vec2[], spacing: number): number[] {
  const n = points.length
  return points.map((p, i) => {
    const before = points[(i - CURVATURE_WINDOW + n) % n]
    const after = points[(i + CURVATURE_WINDOW) % n]
    const inX = p.x - before.x
    const inY = p.y - before.y
    const outX = after.x - p.x
    const outY = after.y - p.y
    const turn = Math.atan2(inX * outY - inY * outX, inX * outX + inY * outY)
    return Math.abs(turn) / (CURVATURE_WINDOW * spacing)
  })
}

function distanceBetween(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

function lerpPoint(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}
