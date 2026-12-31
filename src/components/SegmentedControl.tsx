import type { ReactNode } from 'react'

interface SegmentedControlProps<T extends string | number> {
  /** Read out by screen readers; not shown. */
  legend: string
  /** Radio group name, unique on the page. */
  name: string
  options: readonly { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
}

export function SegmentedControl<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <fieldset className="flex h-12 rounded-sm border border-edge">
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="relative flex cursor-pointer items-center gap-2 px-2 text-lg text-mist has-checked:bg-asphalt has-checked:text-chalk has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-chalk xl:px-4"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
