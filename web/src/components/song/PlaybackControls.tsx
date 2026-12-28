import type { PlaybackController } from '../../player/clock';
import { formatTime, type PlaybackTime } from '../../hooks/usePlaybackTime';

interface PlaybackControlsProps {
  controller: PlaybackController | null;
  playback: PlaybackTime;
}

const SKIP_MS = 5000;

export function PlaybackControls({ controller, playback }: PlaybackControlsProps) {
  const duration = controller?.getDurationMs() ?? null;
  const disabled = !controller;

  return (
    <div className="playback-controls d-flex align-items-center gap-2">
      <button
        type="button"
        className="btn btn-sm btn-outline-secondary"
        disabled={disabled}
        onClick={() => controller?.seekTo(playback.timeMs - SKIP_MS)}
        aria-label="Voltar 5 segundos"
      >
        −5s
      </button>
      <button
        type="button"
        className="btn btn-sm btn-brand play-button"
        disabled={disabled}
        onClick={() => (playback.playing ? controller?.pause() : controller?.play())}
      >
        {playback.playing ? 'Pausar' : 'Tocar'}
      </button>
      {duration !== null ? (
        <input
          type="range"
          className="form-range flex-grow-1"
          min={0}
          max={Math.round(duration)}
          step={100}
          value={Math.min(Math.round(playback.timeMs), Math.round(duration))}
          onChange={(event) => controller?.seekTo(Number(event.target.value))}
          aria-label="Posição da música"
          disabled={disabled}
        />
      ) : (
        <span className="flex-grow-1" />
      )}
      <span className="small text-secondary text-nowrap">
        {formatTime(playback.timeMs)}
        {duration !== null && ` / ${formatTime(duration)}`}
      </span>
    </div>
  );
}
