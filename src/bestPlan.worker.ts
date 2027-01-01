import { bestPlan, type SimConfig } from './sim'

// Searches off the main thread, so the page stays responsive.
self.onmessage = ({ data }: MessageEvent<SimConfig>) => self.postMessage(bestPlan(data))
