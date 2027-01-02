import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Challenge } from './components/Challenge'
import { Controls } from './components/Controls'
import { CornerSpeeds } from './components/CornerSpeeds'
import { Debrief } from './components/Debrief'
import { GapChart } from './components/GapChart'
import { LapHistory } from './components/LapHistory'
import { PinnedMap } from './components/PinnedMap'
import { PitControls } from './components/PitControls'
import { PitStatus } from './components/PitStatus'
import { RaceLink } from './components/RaceLink'
import { Standings } from './components/Standings'
import { TelemetryStrip } from './components/TelemetryStrip'
import { TrackMap } from './components/TrackMap'
import { TrackPicker } from './components/TrackPicker'
import { WeatherStatus } from './components/WeatherStatus'
import { CORNER_NAMES, readShowCorners, saveShowCorners } from './cornerNames'
import { formatLapTime } from './format'
import { useBestPlan } from './hooks/useBestPlan'
import { useMediaQuery } from './hooks/useMediaQuery'
import { useSimulation } from './hooks/useSimulation'
import { readMapStyle, saveMapStyle, type MapStyle } from './mapStyle'
import { linkToRace, randomRace, readLink, type LinkChallenge } from './raceLink'
import {
  createWeather,
  DEFAULT_CAR,
  DEFAULT_RIVALS,
  driveStrategy,
  forecastAt,
  gapToGhost,
  ghostDistance,
  planStrategy,
  pointAt,
  rivalDistance,
  standingsAt,
  stintsOf,
  totalTime,
  wetnessAt,
  type Circuit,
  type RivalRace,
  type SimConfig,
  type Stint,
  type Weather,
} from './sim'

/** What every race has in common. */
const RACE_CONFIG: Pick<SimConfig, 'car' | 'startingCompound' | 'startingFuel'> = {
  car: DEFAULT_CAR,
  startingCompound: 'medium',
  startingFuel: 100,
}

/** Screens narrower than Tailwind's `sm`. */
const PHONE = '(width < 40rem)'

/** The car that comes with a friend's link. */
const FRIEND = { name: 'F', note: 'friend’s car' }

interface Rival extends RivalRace {
  /** Its plan in a few words, or whose car it is. */
  note: string
}

interface Race {
  /** Identifies the race in a link, and seeds its weather. */
  number: number
  circuit: Circuit
  config: SimConfig
  weather: Weather
  rivals: readonly Rival[]
  /** The tire plan of the friend's car, or null without one. */
  plan: readonly Stint[] | null
  /** The time to beat in seconds, or null without one. */
  target: number | null
}

/** A race's weather, and the rivals' races in it, driven in advance. A friend's car is one of them. */
function createRace(
  number: number,
  circuit: Circuit,
  { plan = null, target = null }: LinkChallenge = {},
): Race {
  const weather = createWeather(number)
  const { track, pit, raceLaps } = circuit
  const config = { ...RACE_CONFIG, track, pit, raceLaps, shower: weather.shower }
  const rivals: Rival[] = DEFAULT_RIVALS.map(({ name, note, strategy }) => ({
    name,
    note,
    laps: driveStrategy(config, strategy, weather.rainDue),
  }))
  if (plan === null) return { number, circuit, config, weather, rivals, plan, target }

  const laps = driveStrategy(config, planStrategy(plan))
  rivals.push({ ...FRIEND, laps })
  return { number, circuit, config, weather, rivals, plan, target: totalTime(laps) }
}

/** The race in the page's address, or a random one. */
function openRace(): Race {
  const { race, circuit, plan, target } = readLink(window.location.search)
  return createRace(race ?? randomRace(), circuit, { plan, target })
}

/** Scrolls no further than it takes to show all of it. */
function bringIntoView(element: Element | null | undefined) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' })
}

export function App() {
  const [{ number, circuit, config, weather, rivals, plan, target }, setRace] =
    useState(openRace)
  const {
    state,
    running,
    bestLaps,
    playbackSpeed,
    setPlaybackSpeed,
    play,
    pause,
    reset,
    newRace,
    requestBox,
    cancelBox,
    setStartingTires,
  } = useSimulation(config)
  const [mapStyle, setMapStyle] = useState(readMapStyle)
  const [showCorners, setShowCorners] = useState(readShowCorners)
  const [selectedCorner, setSelectedCorner] = useState<string | null>(null)
  const map = useRef<HTMLDivElement>(null)
  const cornerSpeeds = useRef<HTMLDivElement>(null)
  const pinnedMap = useRef<HTMLDivElement>(null)
  const isPhone = useMediaQuery(PHONE)
  // Only a table row, because the maps' labels have the corner's name too.
  const rowOf = (name: string) =>
    cornerSpeeds.current?.querySelector(`tbody[data-corner="${CSS.escape(name)}"]`)
  // Below lg the map is well above the corner speeds, so selecting in one scrolls to the other.
  // Phones pin a small map above the corner speeds instead of scrolling up.
  const selectFromPanel = useCallback(
    (name: string | null) => {
      if (!isPhone) {
        setSelectedCorner(name)
        if (name !== null) bringIntoView(map.current)
        return
      }
      // The pinned map pushes the rows down as it appears, so scroll by as much to keep them still.
      const rowsTop = () => cornerSpeeds.current?.querySelector('table')?.getBoundingClientRect().top ?? 0
      const before = rowsTop()
      flushSync(() => setSelectedCorner(name))
      window.scrollBy({ top: rowsTop() - before, behavior: 'instant' })

      const row = name === null ? null : rowOf(name)
      if (!row || !pinnedMap.current) return
      const covered = row.getBoundingClientRect().top < pinnedMap.current.getBoundingClientRect().bottom
      if (covered) bringIntoView(row)
    },
    [isPhone],
  )
  const selectFromMap = (name: string | null) => {
    // Straight away, so that the pinned map is there before measuring how far to scroll.
    flushSync(() => setSelectedCorner(name))
    if (name !== null) bringIntoView(rowOf(name))
  }
  const selectFromPinnedMap = (name: string | null) =>
    name === null ? selectFromPanel(null) : selectFromMap(name)
  const corners = CORNER_NAMES[circuit.id]
  const pinnedCorner =
    isPhone && !state.finished ? corners?.find(({ name }) => name === selectedCorner) : undefined
  const best = useBestPlan(config, state.finished)
  const { track, shower, raceLaps } = config
  const { fastestLap, distance, lapTime, raceTime } = state
  const wetness = wetnessAt(shower, raceTime)
  const standings = standingsAt(track, state, rivals)
  const rivalPoints = rivals.map((rival) => ({
    name: rival.name,
    point: pointAt(track, rivalDistance(track, rival, raceTime)),
    isFriend: rival.name === FRIEND.name,
  }))
  const ghost = fastestLap && pointAt(track, ghostDistance(fastestLap, track, lapTime))
  // The car is back on the line once finished, so there is no gap left to measure.
  const gap =
    fastestLap && !state.finished ? gapToGhost(fastestLap, track, distance, lapTime) : null

  const view = {
    track,
    car: pointAt(track, distance),
    ghost,
    rivals: rivalPoints,
    boxing: state.boxRequest !== null,
    inPits: state.pitTimeLeft > 0,
    wetness,
  }

  // Keeps the address a link to this race, and the challenge through a refresh.
  useEffect(() => {
    const link = linkToRace(window.location.href, number, { track: circuit.id, plan, target })
    window.history.replaceState(null, '', link)
  }, [number, circuit, plan, target])

  const start = (race: Race) => {
    setRace(race)
    newRace(race.config)
  }
  const changeMapStyle = (style: MapStyle) => {
    setMapStyle(style)
    saveMapStyle(style)
  }

  const changeShowCorners = (show: boolean) => {
    setShowCorners(show)
    saveShowCorners(show)
  }
  // The same race number brings the same weather, so tracks can be compared.
  const changeCircuit = (next: Circuit) => {
    setSelectedCorner(null)
    start(createRace(number, next))
  }
  const picker = <TrackPicker circuit={circuit} onChange={changeCircuit} />

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-baseline justify-between gap-4 px-5 pt-4 sm:px-8 sm:pt-6">
        <h1 className="text-xl font-semibold">
          Pit wall <span className="font-normal text-mist max-sm:hidden">· Car 1</span>
        </h1>
        <div className="flex gap-6">
          <WeatherStatus forecast={forecastAt(weather, raceTime)} />
          <p className="text-mist max-sm:hidden">
            {picker} {(track.length / 1000).toFixed(1)} km
          </p>
        </div>
      </header>

      {/* Below lg, the standings and controls come before the readouts, so that the
          race order and the pit button fit on one phone screen. */}
      <main className="grid flex-1 grid-rows-[1fr_auto_auto_auto] lg:grid-cols-[1fr_24rem] lg:grid-rows-[1fr_auto]">
        <div className="flex min-w-0 flex-col">
          <PitStatus state={state} standings={standings} />
          {/* Once finished, every car is parked on the line, so the map makes way for the gaps. */}
          <div
            ref={map}
            className={`relative flex-1 sm:min-h-60 ${state.finished ? 'min-h-57' : 'min-h-40'}`}
          >
            <div className="absolute inset-x-5 top-2 bottom-5 sm:inset-x-8 sm:bottom-8">
              {state.finished ? (
                <GapChart laps={state.laps} rivals={rivals} shower={shower} />
              ) : (
                <TrackMap
                  {...view}
                  circuitId={circuit.id}
                  mapStyle={mapStyle}
                  onMapStyleChange={changeMapStyle}
                  showCorners={showCorners}
                  onShowCornersChange={changeShowCorners}
                  selectedCorner={selectedCorner}
                  onSelectCorner={selectFromMap}
                />
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-6 bg-board px-5 py-6 max-lg:order-1 max-lg:flex-col-reverse sm:px-8 lg:col-span-2">
          {state.finished ? (
            <Debrief
              laps={state.laps}
              standings={standings}
              rivals={rivals}
              shower={shower}
              laneTime={config.pit.laneTime}
              best={best}
              hindsight={weather.rainDue !== null}
            />
          ) : (
            <TelemetryStrip state={state} raceLaps={raceLaps} gap={gap} wetness={wetness} />
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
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
              onNewRace={() => start(createRace(randomRace(), circuit))}
            />
          </div>
        </div>
        {/* Beside the map on wide screens, where it scrolls instead of stretching the page. */}
        <section aria-label="Standings and lap history" className="relative max-lg:contents lg:col-start-2 lg:row-start-1">
          <div className="max-lg:contents lg:px-8 lg:py-4 lg:absolute lg:inset-0 lg:overflow-y-auto lg:[scrollbar-gutter:stable]">
            <div className="mb-4 max-lg:px-5 max-sm:mb-2 sm:max-lg:px-8">
              <Standings standings={standings} rivals={rivals} />
              {target !== null && (
                <Challenge target={target} time={state.finished ? totalTime(state.laps) : null} />
              )}
            </div>
            <div className="max-lg:order-2 max-lg:px-5 max-lg:py-4 sm:max-lg:px-8">
              <RaceLink
                key={`${circuit.id} ${number}`}
                race={number}
                track={circuit.id}
                bestPlan={bestLaps && stintsOf(bestLaps)}
              >
                {/* The header has no room for it on phones. */}
                <span className="mr-2 sm:hidden">{picker}</span>
              </RaceLink>
              {bestLaps !== null && (
                <p className="mb-3 tabular-nums">
                  Best race{' '}
                  <span className="font-semibold text-fastest">{formatLapTime(totalTime(bestLaps))}</span>
                </p>
              )}
              {corners && (
                <div ref={cornerSpeeds}>
                  {pinnedCorner && (
                    <PinnedMap
                      {...view}
                      ref={pinnedMap}
                      corners={corners}
                      selectedCorner={pinnedCorner}
                      onSelectCorner={selectFromPinnedMap}
                    />
                  )}
                  <CornerSpeeds
                    track={track}
                    corners={corners}
                    state={state}
                    raceLaps={raceLaps}
                    shower={shower}
                    selected={selectedCorner}
                    onSelect={state.finished ? null : selectFromPanel}
                  />
                </div>
              )}
              <LapHistory laps={state.laps} fastestLap={fastestLap?.lap ?? null} />
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
