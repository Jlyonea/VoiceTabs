import type { MelodyNote } from './melody';

/** Synced chord sheet: when each content line (and each chord in it) starts, in melody time. */
export interface LineTiming {
  lineIndex: number;
  startMs: number;
  /** One entry per chord of the line, in order; null when the time is unknown. */
  chordTimes: (number | null)[];
}

/**
 * Converts the YouTube player time to melody time.
 * youtube_offset_ms is the video time at which the admin's audio file starts.
 */
export function melodyTimeFromVideo(videoTimeMs: number, offsetMs: number): number {
  return videoTimeMs - offsetMs;
}

export function sortTimings(timings: readonly LineTiming[]): LineTiming[] {
  return [...timings].sort((a, b) => a.startMs - b.startMs || a.lineIndex - b.lineIndex);
}

/** Timing of the line being sung at the given time (timings sorted by start), or null before the first one. */
export function activeTimingAt(timings: readonly LineTiming[], timeMs: number): LineTiming | null {
  let low = 0;
  let high = timings.length - 1;
  let found: LineTiming | null = null;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (timings[middle].startMs <= timeMs) {
      found = timings[middle];
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}

/** Position of the chord being played inside the line, or null before the first known chord time. */
export function activeChordAt(timing: LineTiming, timeMs: number): number | null {
  let active: number | null = null;
  timing.chordTimes.forEach((chordTime, position) => {
    if (chordTime !== null && chordTime <= timeMs) {
      active = position;
    }
  });
  return active;
}

const LAST_LINE_MS = 4000;
const TAIL_MS = 2000;

/**
 * Length of a song played by the internal clock (no video): end of the melody or of the last
 * synced line, plus a short tail. Null when the song has neither.
 */
export function internalPlaybackLengthMs(
  melody: readonly MelodyNote[] | null,
  timings: readonly LineTiming[],
): number | null {
  const melodyEnd = (melody ?? []).reduce((end, note) => Math.max(end, note.startMs + note.durationMs), 0);
  const linesEnd = timings.reduce((end, timing) => Math.max(end, timing.startMs + LAST_LINE_MS), 0);
  const end = Math.max(melodyEnd, linesEnd);
  return end > 0 ? end + TAIL_MS : null;
}
