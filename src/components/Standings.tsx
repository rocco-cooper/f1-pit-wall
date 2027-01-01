import { formatGap } from '../format'
import type { Standing } from '../sim'
import { CompoundCode } from './compounds'

/** Every car in race order, with its tires and the gap to the leader. */
interface StandingsProps {
  standings: readonly Standing[]
  rivals: readonly { name: string; note: string }[]
}

export function Standings({ standings, rivals }: StandingsProps) {
  return (
    <table className="w-full text-left tabular-nums">
      <caption className="sr-only">Standings, with gaps to the leader</caption>
      <thead className="sr-only">
        <tr>
          <th>Position</th>
          <th>Car</th>
          <th>Tires</th>
          <th>Gap to leader in seconds</th>
        </tr>
      </thead>
      <tbody>
        {standings.map(({ name, gap, compound, inPits }, i) => (
          <tr key={name} className={name === null ? 'font-semibold text-marker' : ''}>
            <td className="w-8 py-0.5">{i + 1}</td>
            <td className="py-0.5">
              {name ?? 'You'}{' '}
              <span className="ml-1 text-sm font-normal text-mist">
                {inPits ? 'In pits' : rivals.find((rival) => rival.name === name)?.note}
              </span>
            </td>
            <td className="py-0.5">
              <CompoundCode compound={compound} />
            </td>
            <td className="w-20 py-0.5 text-right">{i === 0 ? 'Leader' : formatGap(gap)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
