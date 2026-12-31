import { formatGap } from '../format'
import type { Standing } from '../sim'
import { COMPOUND_NAMES, TireRing } from './compounds'

/** Every car in race order, with its tires and the gap to the leader. */
export function Standings({ standings }: { standings: readonly Standing[] }) {
  return (
    <table className="mb-4 w-full text-left tabular-nums">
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
              {name ?? 'You'}
              {inPits && <span className="ml-2 text-sm font-normal text-mist">In pits</span>}
            </td>
            <td className="py-0.5">
              <span className="flex items-center gap-2">
                <TireRing compound={compound} className="size-3.5 border-3" />
                {COMPOUND_NAMES[compound]}
              </span>
            </td>
            <td className="w-20 py-0.5 text-right">{i === 0 ? 'Leader' : formatGap(gap)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
