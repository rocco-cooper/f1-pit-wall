import { useEffect, useState } from 'react'

const LABELS = {
  idle: 'Copy link',
  copied: 'Copied',
  failed: 'Copy it from the address bar',
}

/** Seconds before the button offers to copy again. */
const MESSAGE_SECONDS = 3

/** The race number, and a button that copies the page's address, which leads to it. */
export function RaceLink({ race }: { race: number }) {
  const [result, setResult] = useState<keyof typeof LABELS>('idle')

  useEffect(() => {
    if (result === 'idle') return
    const timer = setTimeout(() => setResult('idle'), MESSAGE_SECONDS * 1000)
    return () => clearTimeout(timer)
  }, [result])

  const copy = async () => {
    try {
      // Missing on pages not served over HTTPS, and the browser can refuse it.
      await navigator.clipboard.writeText(window.location.href)
      setResult('copied')
    } catch {
      setResult('failed')
    }
  }

  return (
    <p className="mb-3 tabular-nums">
      <span className="text-mist">Race {race} · </span>
      <button
        type="button"
        onClick={copy}
        className="cursor-pointer py-1 underline decoration-edge underline-offset-4 hover:decoration-chalk"
      >
        <span aria-live="polite">{LABELS[result]}</span>
      </button>
    </p>
  )
}
