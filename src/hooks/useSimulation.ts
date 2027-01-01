import { useEffect, useState } from 'react'
import { createSimulation, totalTime, type LapRecord, type SimConfig, type TireCompound } from '../sim'

/** Longest gap to simulate in one frame, so a backgrounded tab doesn't jump ahead. */
const MAX_FRAME_SECONDS = 0.1

export const PLAYBACK_SPEEDS = [1, 5, 20] as const
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]

/**
 * Drives a simulation in real time, or a multiple of it. `config` is only read on mount;
 * call `newRace` to change it.
 */
export function useSimulation(config: SimConfig) {
  const [sim, setSim] = useState(() => createSimulation(config))
  const [state, setState] = useState(sim.getState)
  const [running, setRunning] = useState(false)
  /** The laps of the quickest attempt at this race. Kept through resets, but not a new race. */
  const [bestLaps, setBestLaps] = useState<readonly LapRecord[] | null>(null)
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
          setBestLaps((best) =>
            best === null || totalTime(next.laps) < totalTime(best) ? next.laps : best,
          )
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
    bestLaps,
    playbackSpeed,
    setPlaybackSpeed,
    play: () => setRunning(true),
    pause: () => setRunning(false),
    reset: () => {
      setRunning(false)
      setState(sim.reset())
    },
    newRace: (newConfig: SimConfig) => {
      const next = createSimulation(newConfig)
      setRunning(false)
      setSim(next)
      setState(next.getState())
      setBestLaps(null)
    },
    requestBox: (compound: TireCompound) => setState(sim.requestBox(compound)),
    cancelBox: () => setState(sim.cancelBox()),
    setStartingTires: (compound: TireCompound) => setState(sim.setStartingTires(compound)),
  }
}
