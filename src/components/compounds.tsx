import type { TireCompound } from '../sim'

/** Display order, names and the sport's own sidewall colours. */
export const COMPOUND_OPTIONS: readonly { id: TireCompound; name: string }[] = [
  { id: 'soft', name: 'Soft' },
  { id: 'medium', name: 'Medium' },
  { id: 'hard', name: 'Hard' },
  { id: 'inter', name: 'Inter' },
]

export const COMPOUND_NAMES: Record<TireCompound, string> = {
  soft: 'Soft',
  medium: 'Medium',
  hard: 'Hard',
  inter: 'Inter',
}

const RING_COLORS: Record<TireCompound, string> = {
  soft: 'border-soft',
  medium: 'border-marker',
  hard: 'border-chalk',
  inter: 'border-inter',
}

/** A tire seen from the side, banded in its compound colour. */
export function TireRing({ compound, className }: { compound: TireCompound; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-full ${RING_COLORS[compound]} ${className}`}
    />
  )
}
