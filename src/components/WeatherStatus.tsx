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
      return `Dry, rain in ${formatCountdown(forecast.seconds)}`
    case 'raining':
      return `Raining, ${formatCountdown(forecast.seconds)} left`
    case 'drying':
      return 'Drying'
  }
}
