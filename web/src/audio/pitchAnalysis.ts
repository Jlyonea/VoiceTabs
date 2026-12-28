import { frequencyToMidi, median } from '../domain/notes';

/** Thresholds that decide whether a frame contains a sung note. */
export const MIN_CLARITY = 0.9;
export const MIN_RMS = 0.01;
export const MIN_FREQUENCY = 65;
export const MAX_FREQUENCY = 1100;

export interface PitchFrame {
  /** Fractional MIDI number, or null when the frame is not voiced. */
  midi: number | null;
  frequency: number;
  clarity: number;
  rms: number;
  /** Time represented by the frame (hop size / sample rate). */
  durationMs: number;
  voiced: boolean;
}

export function isVoiced(frequency: number, clarity: number, rms: number): boolean {
  return (
    Number.isFinite(frequency) &&
    clarity >= MIN_CLARITY &&
    rms >= MIN_RMS &&
    frequency >= MIN_FREQUENCY &&
    frequency <= MAX_FREQUENCY
  );
}

export function createPitchFrame(frequency: number, clarity: number, rms: number, durationMs: number): PitchFrame {
  const voiced = isVoiced(frequency, clarity, rms);
  return { midi: voiced ? frequencyToMidi(frequency) : null, frequency, clarity, rms, durationMs, voiced };
}

/**
 * Removes isolated octave jumps and jitter: median of the last voiced readings.
 * A few unvoiced frames in a row (a breath, a consonant) reset the history.
 */
export class PitchSmoother {
  private readonly history: number[] = [];
  private unvoicedStreak = 0;

  constructor(
    private readonly size = 3,
    private readonly resetAfterUnvoiced = 4,
  ) {}

  push(midi: number | null): number | null {
    if (midi === null) {
      this.unvoicedStreak += 1;
      if (this.unvoicedStreak >= this.resetAfterUnvoiced) {
        this.history.length = 0;
      }
      return null;
    }
    this.unvoicedStreak = 0;
    this.history.push(midi);
    if (this.history.length > this.size) {
      this.history.shift();
    }
    return median(this.history);
  }

  reset(): void {
    this.history.length = 0;
    this.unvoicedStreak = 0;
  }
}
