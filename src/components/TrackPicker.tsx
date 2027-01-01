import { CIRCUITS, type Circuit, type CircuitId } from '../sim'

interface TrackPickerProps {
  circuit: Circuit
  onChange: (circuit: Circuit) => void
}

/** Names the track, and changes it. */
export function TrackPicker({ circuit, onChange }: TrackPickerProps) {
  return (
    <select
      aria-label="Track"
      value={circuit.id}
      onChange={(event) => {
        const id = event.target.value as CircuitId
        const next = CIRCUITS.find((circuit) => circuit.id === id)
        if (next) onChange(next)
      }}
      className="-my-1 cursor-pointer rounded-sm border border-edge bg-board px-1.5 text-chalk hover:border-chalk"
    >
      {CIRCUITS.map(({ id, track }) => (
        <option key={id} value={id}>
          {track.name}
        </option>
      ))}
    </select>
  )
}
