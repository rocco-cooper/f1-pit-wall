import { Button } from './Button'

interface ControlsProps {
  running: boolean
  onPlay: () => void
  onPause: () => void
  onReset: () => void
}

export function Controls({ running, onPlay, onPause, onReset }: ControlsProps) {
  return (
    <div className="flex gap-3">
      <Button variant="primary" onClick={running ? onPause : onPlay} className="min-w-28">
        {running ? 'Pause' : 'Play'}
      </Button>
      <Button variant="secondary" onClick={onReset}>
        Reset
      </Button>
    </div>
  )
}
