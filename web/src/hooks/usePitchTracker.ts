import { useCallback, useEffect, useRef, useState } from 'react';
import { PitchSmoother, type PitchFrame } from '../audio/pitchAnalysis';
import { microphoneErrorMessage, PitchTracker } from '../audio/pitchTracker';

export type MicrophoneStatus = 'idle' | 'starting' | 'listening' | 'error';

export interface PitchTrackerState {
  status: MicrophoneStatus;
  error: string | null;
  /** Smoothed MIDI value of the latest frame, or null when silent. */
  midi: number | null;
  /** Latest raw frame (useful for level meters). */
  frame: PitchFrame | null;
  start: () => Promise<void>;
  stop: () => void;
}

/**
 * Microphone pitch for components. onFrame receives every frame with the smoothed MIDI value
 * (frames arrive about 40 times per second); the returned state is updated at the same rate.
 */
export function usePitchTracker(onFrame?: (frame: PitchFrame, smoothedMidi: number | null) => void): PitchTrackerState {
  const [status, setStatus] = useState<MicrophoneStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [midi, setMidi] = useState<number | null>(null);
  const [frame, setFrame] = useState<PitchFrame | null>(null);
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;
  const trackerRef = useRef<PitchTracker | null>(null);
  const smootherRef = useRef(new PitchSmoother());

  const stop = useCallback(() => {
    trackerRef.current?.stop();
    trackerRef.current = null;
    smootherRef.current.reset();
    setMidi(null);
    setFrame(null);
    setStatus((current) => (current === 'error' ? current : 'idle'));
  }, []);

  const start = useCallback(async () => {
    if (trackerRef.current) {
      return;
    }
    setError(null);
    setStatus('starting');
    const tracker = new PitchTracker((next) => {
      const smoothed = smootherRef.current.push(next.midi);
      setMidi(smoothed);
      setFrame(next);
      onFrameRef.current?.(next, smoothed);
    });
    trackerRef.current = tracker;
    try {
      await tracker.start();
      if (trackerRef.current === tracker) {
        setStatus('listening');
      } else {
        tracker.stop();
      }
    } catch (reason) {
      if (trackerRef.current === tracker) {
        trackerRef.current = null;
      }
      setError(microphoneErrorMessage(reason));
      setStatus('error');
    }
  }, []);

  useEffect(
    () => () => {
      trackerRef.current?.stop();
      trackerRef.current = null;
    },
    [],
  );

  return { status, error, midi, frame, start, stop };
}
