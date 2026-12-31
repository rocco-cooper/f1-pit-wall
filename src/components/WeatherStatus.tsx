import { formatCountdown } from '../format'
import type { Forecast } from '../sim'

export function WeatherStatus({ forecast }: { forecast: Forecast }) {
  const wet = forecast.phase === 'raining' || forecast.phase === 'drying'
  return (
    <p className={`font-semibold tabular-nums ${wet ? 'text-cold' : 'text-chalk'}`}>
      {describeForecast(forecast)}
    </p>
  )
}

function describeForecast(forecast: Forecast): string {
  switch (forecast.phase) {
    case 'dry':
      return 'Dry'
    case 'rain-expected':
      return `Rain in ${formatCountdown(forecast.seconds)}`
    case 'raining':
      return `Rain, stops in ${formatCountdown(forecast.seconds)}`
    case 'drying':
      return 'Track drying'
  }
}
