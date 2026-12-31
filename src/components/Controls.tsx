import { PLAYBACK_SPEEDS, type PlaybackSpeed } from '../hooks/useSimulation'
import { Button } from './Button'
import { SegmentedControl } from './SegmentedControl'

const SPEED_CHOICES = PLAYBACK_SPEEDS.map((value) => ({ value, label: `${value}×` }))

interface ControlsProps {
  running: boolean
  finished: boolean
  playbackSpeed: PlaybackSpeed
  onPlaybackSpeedChange: (speed: PlaybackSpeed) => void
  onPlay: () => void
  onPause: () => void
  onReset: () => void
  onNewRace: () => void
}

export function Controls({
  running,
  finished,
  playbackSpeed,
  onPlaybackSpeedChange,
  onPlay,
  onPause,
  onReset,
  onNewRace,
}: ControlsProps) {
  return (
    <div className="flex flex-wrap gap-2 xl:gap-3">
      <SegmentedControl
        legend="Playback speed"
        name="playback-speed"
        options={SPEED_CHOICES}
        value={playbackSpeed}
        onChange={onPlaybackSpeedChange}
      />
      <Button
        variant="primary"
        onClick={running ? onPause : onPlay}
        disabled={finished}
        className="min-w-20 xl:min-w-28"
      >
        {running ? 'Pause' : 'Play'}
      </Button>
      <Button variant="secondary" onClick={onReset}>
        Reset
      </Button>
      <Button variant="secondary" onClick={onNewRace}>
        New race
      </Button>
    </div>
  )
}
