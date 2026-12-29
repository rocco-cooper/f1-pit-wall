import type { ReactNode } from 'react'

const VARIANTS = {
  primary: 'bg-chalk text-board enabled:hover:bg-white',
  secondary: 'border border-edge text-chalk enabled:hover:bg-dusk',
}

interface ButtonProps {
  variant: keyof typeof VARIANTS
  onClick: () => void
  disabled?: boolean
  className?: string
  children: ReactNode
}

export function Button({ variant, onClick, disabled, className = '', children }: ButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`h-12 rounded-sm px-4 text-lg sm:px-6 font-semibold enabled:cursor-pointer disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  )
}
