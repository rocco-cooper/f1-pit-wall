import type { ReactNode } from 'react'
import { formatGap, formatLapTime, toKmh } from '../format'
import { BRAKE_WINDOW, TIRE_WINDOW, type SimState, type TempWindow } from '../sim'
import { COMPOUND_NAMES, TireRing } from './compounds'
import { describeTemp } from './temperature'

const ROW = 'flex flex-wrap gap-x-3 gap-y-3 sm:gap-x-4 xl:gap-x-10'

interface TelemetryStripProps {
  state: SimState
  raceLaps: number
  /** Seconds behind the fastest lap, or null before there is one. */
  gap: number | null
  /** Track wetness from 0 to 1. */
  wetness: number
}

export function TelemetryStrip({ state, raceLaps, gap, wetness }: TelemetryStripProps) {
  const { lap, lapTime, lastLapTime, speed, fuel, tires, brakeTemp } = state
  return (
    // Tires come first on small screens, where the second row can be off the bottom.
    <div className="flex flex-col gap-3 max-lg:flex-col-reverse sm:gap-4">
      <dl className={ROW}>
        <Reading label="Lap" unit={`/ ${raceLaps}`} width="min-w-[calc(2ch+2.5rem)]">
          {lap}
        </Reading>
        <Reading label="Time" width="min-w-[8ch]">
          {formatLapTime(lapTime)}
        </Reading>
        <Reading label="Last lap" width="min-w-[8ch]">
          {lastLapTime === null ? '-:--.---' : formatLapTime(lastLapTime)}
        </Reading>
        <Reading label="Speed" unit="km/h" width="min-w-[calc(3ch+3.5rem)]">
          {toKmh(speed)}
        </Reading>
        <Reading label="Fuel" unit="kg" width="min-w-[calc(5ch+1.75rem)]">
          {fuel.toFixed(1)}
        </Reading>
        <GapReading gap={gap} />
      </dl>
      <dl className={ROW}>
        <Reading label="Tires" width="min-w-[8ch]">
          <span className="flex items-center gap-[0.2em]">
            <TireRing compound={tires.compound} className="size-[0.7em] border-[0.13em]" />
            {COMPOUND_NAMES[tires.compound]}
          </span>
        </Reading>
        <Reading label="Tire wear" unit="%" width="min-w-[calc(3ch+1.5rem)]">
          {Math.round(tires.wear * 100)}
        </Reading>
        <Reading label="Track wetness" unit="%" width="min-w-[calc(3ch+1.5rem)]">
          {Math.round(wetness * 100)}
        </Reading>
        <TempReading label="Tire temp" temp={tires.temperature} window={TIRE_WINDOW} />
        <TempReading label="Brake temp" temp={brakeTemp} window={BRAKE_WINDOW} />
      </dl>
    </div>
  )
}

function GapReading({ gap }: { gap: number | null }) {
  const text = gap === null ? '-' : formatGap(gap)
  const color = text.startsWith('+') ? 'text-hot' : text.startsWith('−') ? 'text-optimal' : undefined
  return (
    <Reading label="Gap to fastest" unit="s" color={color} width="min-w-[calc(6ch+1rem)]">
      {text}
    </Reading>
  )
}

interface TempReadingProps {
  label: string
  temp: number
  window: TempWindow
}

function TempReading({ label, temp, window }: TempReadingProps) {
  // Rounded first, so the wording always agrees with the number shown.
  const degrees = Math.round(temp)
  const { word, color } = describeTemp(degrees, window)
  return (
    <Reading label={label} unit={`°C ${word}`} color={color} width="min-w-[calc(3ch+6rem)]">
      {degrees}
    </Reading>
  )
}

interface ReadingProps {
  label: string
  unit?: string
  /** Text colour class for the value. */
  color?: string
  /** Reserved space, so neighbours stay put as the value changes. */
  width: string
  children: ReactNode
}

function Reading({ label, unit, color = 'text-marker', width, children }: ReadingProps) {
  return (
    <div>
      <dt className="text-mist">{label}</dt>
      <dd
        className={`${width} flex items-baseline gap-2 text-2xl leading-none font-semibold tabular-nums [font-stretch:75%] sm:text-5xl`}
      >
        <span className={color}>{children}</span>
        {unit && (
          <span className="text-base leading-none font-normal text-mist [font-stretch:100%]">
            {unit}
          </span>
        )}
      </dd>
    </div>
  )
}
