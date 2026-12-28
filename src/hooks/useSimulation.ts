import { useEffect, useState } from 'react'
import { createSimulation, type SimConfig, type TireCompound } from '../sim'

/** Longest gap to simulate in one frame, so a backgrounded tab doesn't jump ahead. */
const MAX_FRAME_SECONDS = 0.1

/** Drives a simulation in real time. `config` is read once, on mount. */
export function useSimulation(config: SimConfig) {
  const [sim] = useState(() => createSimulation(config))
  const [state, setState] = useState(sim.getState)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running) return
    let previous: number | null = null
    let frame = requestAnimationFrame(function tick(now) {
      if (previous !== null) {
        setState(sim.advance(Math.min((now - previous) / 1000, MAX_FRAME_SECONDS)))
      }
      previous = now
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [running, sim])

  return {
    state,
    running,
    play: () => setRunning(true),
    pause: () => setRunning(false),
    reset: () => {
      setRunning(false)
      setState(sim.reset())
    },
    requestBox: (compound: TireCompound) => setState(sim.requestBox(compound)),
    cancelBox: () => setState(sim.cancelBox()),
  }
}
