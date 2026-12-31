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

/** Ring and initial, as on a timing screen. Screen readers get the full name. */
export function CompoundCode({ compound }: { compound: TireCompound }) {
  return (
    <span className="flex items-center gap-2">
      <TireRing compound={compound} className="size-3.5 border-3" />
      <span aria-hidden="true">{COMPOUND_NAMES[compound][0]}</span>
      <span className="sr-only">{COMPOUND_NAMES[compound]}</span>
    </span>
  )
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
