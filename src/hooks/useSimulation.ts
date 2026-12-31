import { useEffect, useState } from 'react'
import { createSimulation, totalTime, type SimConfig, type TireCompound } from '../sim'

/** Longest gap to simulate in one frame, so a backgrounded tab doesn't jump ahead. */
const MAX_FRAME_SECONDS = 0.1

export const PLAYBACK_SPEEDS = [1, 5, 20] as const
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]

/** Drives a simulation in real time, or a multiple of it. `config` is read once, on mount. */
export function useSimulation(config: SimConfig) {
  const [sim] = useState(() => createSimulation(config))
  const [state, setState] = useState(sim.getState)
  const [running, setRunning] = useState(false)
  /** Lowest total time of any finished race, in seconds. Kept through resets. */
  const [bestTotal, setBestTotal] = useState<number | null>(null)
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1)

  useEffect(() => {
    if (!running) return
    let previous: number | null = null
    let frame = requestAnimationFrame(function tick(now) {
      if (previous !== null) {
        const elapsed = Math.min((now - previous) / 1000, MAX_FRAME_SECONDS)
        const next = sim.advance(elapsed * playbackSpeed)
        setState(next)
        if (next.finished) {
          const total = totalTime(next.laps)
          setBestTotal((best) => (best === null ? total : Math.min(best, total)))
          setRunning(false)
          return
        }
      }
      previous = now
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [running, playbackSpeed, sim])

  return {
    state,
    running,
    bestTotal,
    playbackSpeed,
    setPlaybackSpeed,
    play: () => setRunning(true),
    pause: () => setRunning(false),
    reset: () => {
      setRunning(false)
      setState(sim.reset())
    },
    requestBox: (compound: TireCompound) => setState(sim.requestBox(compound)),
    cancelBox: () => setState(sim.cancelBox()),
    setStartingTires: (compound: TireCompound) => setState(sim.setStartingTires(compound)),
  }
}
