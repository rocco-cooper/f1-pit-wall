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
    case 'no-rain':
      return 'No rain forecast'
    case 'rain-risk':
      return `Rain risk in ${formatCountdownRange(forecast.earliest, forecast.latest)}`
    case 'rain-expected':
      return `Rain in ${formatCountdownRange(forecast.earliest, forecast.latest)}`
    case 'missed':
      return 'Rain missed us'
    case 'raining': {
      const left = formatCountdownRange(forecast.earliest, forecast.latest)
      return `${forecast.light ? 'Light' : 'Heavy'} rain, ${left} left`
    }
    case 'drying':
      return 'Track drying'
    case 'dry':
      return 'Dry'
  }
}
