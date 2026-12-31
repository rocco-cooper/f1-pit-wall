import { Controls } from './components/Controls'
import { LapHistory } from './components/LapHistory'
import { PitControls } from './components/PitControls'
import { PitStatus } from './components/PitStatus'
import { Standings } from './components/Standings'
import { TelemetryStrip } from './components/TelemetryStrip'
import { TrackView } from './components/TrackView'
import { WeatherStatus } from './components/WeatherStatus'
import { formatLapTime } from './format'
import { useSimulation } from './hooks/useSimulation'
import {
  DEFAULT_CAR,
  DEFAULT_PIT,
  DEFAULT_RIVALS,
  DEFAULT_SHOWER,
  driveStrategy,
  forecastAt,
  gapToGhost,
  ghostDistance,
  pointAt,
  rivalDistance,
  standingsAt,
  testCircuit,
  wetnessAt,
  type RivalRace,
  type SimConfig,
} from './sim'

const CONFIG: SimConfig = {
  track: testCircuit,
  car: DEFAULT_CAR,
  pit: DEFAULT_PIT,
  startingCompound: 'medium',
  startingFuel: 100,
  raceLaps: 20,
  shower: DEFAULT_SHOWER,
}

/** Driven once, when the page loads: the same race happens every time. */
const RIVALS: readonly RivalRace[] = DEFAULT_RIVALS.map(({ name, strategy }) => ({
  name,
  laps: driveStrategy(CONFIG, strategy),
}))

export function App() {
  const {
    state,
    running,
    bestTotal,
    playbackSpeed,
    setPlaybackSpeed,
    play,
    pause,
    reset,
    requestBox,
    cancelBox,
    setStartingTires,
  } = useSimulation(CONFIG)
  const { track, shower, raceLaps } = CONFIG
  const { fastestLap, distance, lapTime, raceTime } = state
  const wetness = wetnessAt(shower, raceTime)
  const standings = standingsAt(track, state, RIVALS)
  const rivalPoints = RIVALS.map((rival) => ({
    name: rival.name,
    point: pointAt(track, rivalDistance(track, rival, raceTime)),
  }))
  const ghost = fastestLap && pointAt(track, ghostDistance(fastestLap, track, lapTime))
  // The car is back on the line once finished, so there is no gap left to measure.
  const gap =
    fastestLap && !state.finished ? gapToGhost(fastestLap, track, distance, lapTime) : null

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-baseline justify-between gap-4 px-5 pt-4 sm:px-8 sm:pt-6">
        <h1 className="text-xl font-semibold">
          Pit wall <span className="font-normal text-mist">· Car 1</span>
        </h1>
        <div className="flex gap-6">
          <WeatherStatus forecast={forecastAt(shower, raceTime)} />
          <p className="text-mist max-sm:hidden">
            {track.name}, {(track.length / 1000).toFixed(1)} km
          </p>
        </div>
      </header>

      <main className="grid flex-1 grid-rows-[1fr_auto_auto] lg:grid-cols-[1fr_24rem] lg:grid-rows-[1fr_auto]">
        <div className="flex min-w-0 flex-col">
          <PitStatus state={state} standings={standings} />
          <div className="relative min-h-60 flex-1">
            <div className="absolute inset-x-5 top-2 bottom-5 sm:inset-x-8 sm:bottom-8">
              <TrackView
                track={track}
                car={pointAt(track, distance)}
                ghost={ghost}
                rivals={rivalPoints}
                boxing={state.boxRequest !== null}
                inPits={state.pitTimeLeft > 0}
                wetness={wetness}
              />
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-6 bg-board px-5 py-6 sm:px-8 lg:col-span-2">
          <TelemetryStrip state={state} raceLaps={raceLaps} gap={gap} wetness={wetness} />
          <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3">
            <PitControls
              state={state}
              finalLap={state.lap === raceLaps}
              onBox={requestBox}
              onCancel={cancelBox}
              onStartingTiresChange={setStartingTires}
            />
            <Controls
              running={running}
              finished={state.finished}
              playbackSpeed={playbackSpeed}
              onPlaybackSpeedChange={setPlaybackSpeed}
              onPlay={play}
              onPause={pause}
              onReset={reset}
            />
          </div>
        </div>
        {/* Beside the map on wide screens, where it scrolls instead of stretching the page. */}
        <section aria-label="Standings and lap history" className="relative lg:col-start-2 lg:row-start-1">
          <div className="px-5 py-4 sm:px-8 lg:absolute lg:inset-0 lg:overflow-y-auto">
            <Standings standings={standings} rivals={DEFAULT_RIVALS} />
            {bestTotal !== null && (
              <p className="mb-3 tabular-nums">
                Best race{' '}
                <span className="font-semibold text-fastest">{formatLapTime(bestTotal)}</span>
              </p>
            )}
            <LapHistory laps={state.laps} fastestLap={fastestLap?.lap ?? null} />
          </div>
        </section>
      </main>
    </div>
  )
}
