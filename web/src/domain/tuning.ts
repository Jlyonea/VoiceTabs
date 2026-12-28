import type { MelodyNote } from './melody';

/** Tolerance (cents) inside which the singer is considered in tune. */
export const DEFAULT_TOLERANCE_CENTS = 30;
/** Start of each note ignored while scoring, so the singer has time to reach the pitch. */
export const DEFAULT_ATTACK_MS = 80;

/**
 * Note that should be sounding at the given melody time (notes sorted by start).
 * The first attackMs of each note (at most a third of it) is ignored.
 */
export function noteAt(notes: readonly MelodyNote[], timeMs: number, attackMs = DEFAULT_ATTACK_MS): MelodyNote | null {
  let low = 0;
  let high = notes.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (notes[middle].startMs <= timeMs) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  if (found < 0) {
    return null;
  }
  const note = notes[found];
  const attack = Math.min(attackMs, note.durationMs / 3);
  if (timeMs < note.startMs + attack || timeMs >= note.startMs + note.durationMs) {
    return null;
  }
  return note;
}

/** Next note that starts after the given time (to show what is coming). */
export function nextNoteAfter(notes: readonly MelodyNote[], timeMs: number): MelodyNote | null {
  return notes.find((note) => note.startMs > timeMs) ?? null;
}

/**
 * Distance in cents from the expected note, ignoring the octave (-600..+600).
 * Negative means the voice is below the note.
 */
export function octaveFoldedCents(sungMidi: number, expectedMidi: number): number {
  const cents = (sungMidi - expectedMidi) * 100;
  const folded = ((((cents + 600) % 1200) + 1200) % 1200) - 600;
  return folded === -600 && cents > 0 ? 600 : folded;
}

export type TuningDirection = 'in-tune' | 'go-up' | 'go-down';

export function tuningDirection(cents: number, toleranceCents = DEFAULT_TOLERANCE_CENTS): TuningDirection {
  if (Math.abs(cents) <= toleranceCents) {
    return 'in-tune';
  }
  return cents < 0 ? 'go-up' : 'go-down';
}

export interface TuningStats {
  scoredFrames: number;
  inTuneFrames: number;
  totalAbsCents: number;
}

export function emptyTuningStats(): TuningStats {
  return { scoredFrames: 0, inTuneFrames: 0, totalAbsCents: 0 };
}

export function addTuningFrame(
  stats: TuningStats,
  cents: number,
  toleranceCents = DEFAULT_TOLERANCE_CENTS,
): TuningStats {
  return {
    scoredFrames: stats.scoredFrames + 1,
    inTuneFrames: stats.inTuneFrames + (Math.abs(cents) <= toleranceCents ? 1 : 0),
    totalAbsCents: stats.totalAbsCents + Math.abs(cents),
  };
}

/** Percentage (0..100) of scored frames that were in tune. */
export function tuningAccuracy(stats: TuningStats): number {
  return stats.scoredFrames === 0 ? 0 : Math.round((stats.inTuneFrames / stats.scoredFrames) * 100);
}

export function averageAbsCents(stats: TuningStats): number {
  return stats.scoredFrames === 0 ? 0 : Math.round(stats.totalAbsCents / stats.scoredFrames);
}
