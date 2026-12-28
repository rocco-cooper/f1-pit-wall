import { Controls } from './components/Controls'
import { PitControls } from './components/PitControls'
import { PitStatus } from './components/PitStatus'
import { TelemetryStrip } from './components/TelemetryStrip'
import { TrackView } from './components/TrackView'
import { useSimulation } from './hooks/useSimulation'
import { DEFAULT_CAR, DEFAULT_PIT, pointAt, testCircuit, type SimConfig } from './sim'

const CONFIG: SimConfig = {
  track: testCircuit,
  car: DEFAULT_CAR,
  pit: DEFAULT_PIT,
  startingCompound: 'medium',
  startingFuel: 100,
}

export function App() {
  const { state, running, play, pause, reset, requestBox, cancelBox } = useSimulation(CONFIG)
  const { track } = CONFIG

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-baseline justify-between gap-4 px-5 pt-4 sm:px-8 sm:pt-6">
        <h1 className="text-xl font-semibold">Pit wall</h1>
        <p className="text-mist">
          {track.name}, {(track.length / 1000).toFixed(1)} km
        </p>
      </header>

      <main className="flex flex-1 flex-col">
        <PitStatus state={state} />
        <div className="relative min-h-60 flex-1">
          <div className="absolute inset-x-5 top-2 bottom-5 sm:inset-x-8 sm:bottom-8">
            <TrackView
              track={track}
              car={pointAt(track, state.distance)}
              boxing={state.boxRequest !== null}
              inPits={state.pitTimeLeft > 0}
            />
          </div>
        </div>
        <div className="flex flex-col gap-6 bg-board px-5 py-6 sm:px-8">
          <TelemetryStrip state={state} />
          <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3">
            <PitControls state={state} onBox={requestBox} onCancel={cancelBox} />
            <Controls running={running} onPlay={play} onPause={pause} onReset={reset} />
          </div>
        </div>
      </main>
    </div>
  )
}
