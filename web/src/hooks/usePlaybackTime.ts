import { useEffect, useState } from 'react';
import type { PlaybackController } from '../player/clock';

export interface PlaybackTime {
  timeMs: number;
  playing: boolean;
}

const UPDATE_INTERVAL_MS = 66;

/** Reads the controller in an animation frame loop and updates about 15 times per second. */
export function usePlaybackTime(controller: PlaybackController | null): PlaybackTime {
  const [state, setState] = useState<PlaybackTime>({ timeMs: 0, playing: false });

  useEffect(() => {
    if (!controller) {
      setState({ timeMs: 0, playing: false });
      return;
    }
    let frame = 0;
    let lastUpdate = -Infinity;
    const tick = (now: number) => {
      if (now - lastUpdate >= UPDATE_INTERVAL_MS) {
        lastUpdate = now;
        const next = { timeMs: controller.getTimeMs(), playing: controller.isPlaying() };
        setState((current) =>
          current.timeMs === next.timeMs && current.playing === next.playing ? current : next,
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [controller]);

  return state;
}

export function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
