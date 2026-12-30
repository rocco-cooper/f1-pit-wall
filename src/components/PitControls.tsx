import { useState } from 'react'
import type { SimState, TireCompound } from '../sim'
import { Button } from './Button'
import { COMPOUND_OPTIONS, TireRing } from './compounds'
import { SegmentedControl } from './SegmentedControl'

const COMPOUND_CHOICES = COMPOUND_OPTIONS.map(({ id, name }) => ({
  value: id,
  label: (
    <>
      <TireRing compound={id} className="size-4 border-3" />
      {/* Phones only have room for the initial. */}
      <span aria-hidden="true" className="sm:hidden">
        {name[0]}
      </span>
      <span className="max-sm:sr-only">{name}</span>
    </>
  ),
}))

interface PitControlsProps {
  state: SimState
  /** A stop on the final lap would never happen, so it can't be requested. */
  finalLap: boolean
  onBox: (compound: TireCompound) => void
  onCancel: () => void
}

export function PitControls({ state, finalLap, onBox, onCancel }: PitControlsProps) {
  const [selected, setSelected] = useState<TireCompound>('hard')
  const boxing = state.boxRequest !== null
  const inPits = state.pitTimeLeft > 0

  const select = (compound: TireCompound) => {
    setSelected(compound)
    if (boxing) onBox(compound)
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <SegmentedControl
        legend="Tires for the next stop"
        name="next-compound"
        options={COMPOUND_CHOICES}
        value={selected}
        onChange={select}
      />
      <Button
        variant={boxing ? 'secondary' : 'primary'}
        onClick={boxing ? onCancel : () => onBox(selected)}
        disabled={inPits || finalLap}
        className="min-w-38"
      >
        {boxing ? 'Cancel stop' : finalLap ? 'Final lap' : 'Box this lap'}
      </Button>
    </div>
  )
}
