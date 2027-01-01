import { useEffect, useState } from 'react'
import type { LapRecord, SimConfig } from '../sim'

export type BestPlan = readonly LapRecord[] | 'searching' | 'failed'

/**
 * Searches for the fastest plan in the background, from the first time a race is finished.
 * `config` identifies the race: the result is kept while it stays the same, and a search still
 * going is dropped when it changes.
 */
export function useBestPlan(config: SimConfig, finished: boolean): BestPlan {
  const [finishedRace, setFinishedRace] = useState<SimConfig | null>(null)
  const [found, setFound] = useState<{ race: SimConfig; plan: BestPlan } | null>(null)
  if (finished && finishedRace !== config) setFinishedRace(config)
  // Stays true through a reset, so that one doesn't interrupt the search.
  const wanted = finishedRace === config

  useEffect(() => {
    if (!wanted) return
    const worker = new Worker(new URL('../bestPlan.worker.ts', import.meta.url), { type: 'module' })
    const finish = (plan: BestPlan) => {
      worker.terminate()
      setFound({ race: config, plan })
    }
    worker.onmessage = ({ data }: MessageEvent<readonly LapRecord[]>) => finish(data)
    worker.onerror = () => finish('failed')
    worker.postMessage(config)
    return () => worker.terminate()
  }, [wanted, config])

  return found?.race === config ? found.plan : 'searching'
}
