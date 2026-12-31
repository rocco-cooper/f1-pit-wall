import { formatCountdownRange } from '../format'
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
      return `Rain in ${formatCountdownRange(forecast.earliest, forecast.latest)}`
    case 'raining':
      return `Rain, stops in ${formatCountdownRange(forecast.earliest, forecast.latest)}`
    case 'drying':
      return 'Track drying'
  }
}
