import { useState } from 'react'
import type { SimState, TireCompound } from '../sim'
import { Button } from './Button'
import { COMPOUND_NAMES, COMPOUND_OPTIONS, TireRing } from './compounds'

interface PitControlsProps {
  state: SimState
  onBox: (compound: TireCompound) => void
  onCancel: () => void
}

export function PitControls({ state, onBox, onCancel }: PitControlsProps) {
  const [selected, setSelected] = useState<TireCompound>('hard')
  const boxing = state.boxRequest !== null
  const inPits = state.pitTimeLeft > 0

  const select = (compound: TireCompound) => {
    setSelected(compound)
    if (boxing) onBox(compound)
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <fieldset className="flex h-12 rounded-sm border border-edge">
        <legend className="sr-only">Tires for the next stop</legend>
        {COMPOUND_OPTIONS.map(({ id, name }) => (
          <label
            key={id}
            className="flex cursor-pointer items-center gap-2 px-3 text-lg text-mist has-checked:bg-asphalt has-checked:text-chalk has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-chalk sm:px-4"
          >
            <input
              type="radio"
              name="next-compound"
              value={id}
              checked={selected === id}
              onChange={() => select(id)}
              className="sr-only"
            />
            <TireRing compound={id} className="size-4 border-3" />
            {name}
          </label>
        ))}
      </fieldset>
      <Button
        variant={boxing ? 'secondary' : 'primary'}
        onClick={boxing ? onCancel : () => onBox(selected)}
        disabled={inPits}
        className="min-w-38"
      >
        {boxing ? 'Cancel stop' : 'Box this lap'}
      </Button>
      <p className="min-h-6 text-mist max-sm:basis-full">{describeStop(state)}</p>
    </div>
  )
}

function describeStop({ pitTimeLeft, boxRequest, lap }: SimState): string {
  if (pitTimeLeft > 0) return `In the pits for ${Math.ceil(pitTimeLeft)} s`
  if (boxRequest) return `${COMPOUND_NAMES[boxRequest]} tires at the end of lap ${lap}`
  return ''
}
