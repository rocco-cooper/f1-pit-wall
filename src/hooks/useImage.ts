import { useCallback, useEffect, useState } from 'react'

export type ImageStatus = 'loading' | 'ready' | 'failed'

/**
 * Downloads and decodes an image before it's shown. The result is kept with its address, so one
 * that arrives late is never taken for another. Null downloads nothing.
 */
export function useImage(src: string | null): { status: ImageStatus; retry: () => void } {
  const [result, setResult] = useState<{ src: string; status: ImageStatus } | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (src === null) return
    let dropped = false
    const finish = (status: ImageStatus) => {
      if (!dropped) setResult({ src, status })
    }
    finish('loading')
    const image = new Image()
    image.src = src
    image.decode().then(
      () => finish('ready'),
      () => finish('failed'),
    )
    return () => {
      dropped = true
    }
  }, [src, attempt])

  const retry = useCallback(() => setAttempt((attempt) => attempt + 1), [])
  return { status: result?.src === src ? (result?.status ?? 'loading') : 'loading', retry }
}
