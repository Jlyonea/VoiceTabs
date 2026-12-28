/** Note names, pitch classes and frequency math (equal temperament, A4 = 440 Hz). */

export const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const A4_FREQUENCY = 440;
export const A4_MIDI = 69;

const LETTER_PITCH_CLASS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Positive modulo 12 (pitch class of any semitone count). */
export function mod12(value: number): number {
  return ((value % 12) + 12) % 12;
}

/** Parses a note name such as "C", "F#", "Bb", "C♯" or "B♭" into a pitch class (0 = C). */
export function parseNoteName(name: string): number | null {
  const match = /^([A-Ga-g])([#♯b♭]?)$/.exec(name.trim());
  if (!match) {
    return null;
  }
  const base = LETTER_PITCH_CLASS[match[1].toUpperCase()];
  const accidental = match[2];
  if (accidental === '#' || accidental === '♯') {
    return mod12(base + 1);
  }
  if (accidental === 'b' || accidental === '♭') {
    return mod12(base - 1);
  }
  return base;
}

export function pitchClassName(pitchClass: number, preferFlats = false): string {
  const names = preferFlats ? FLAT_NAMES : SHARP_NAMES;
  return names[mod12(Math.round(pitchClass))];
}

/** Note name with octave in scientific notation, e.g. 69 -> "A4". */
export function midiToNoteName(midi: number, preferFlats = false): string {
  const rounded = Math.round(midi);
  const octave = Math.floor(rounded / 12) - 1;
  return `${pitchClassName(rounded, preferFlats)}${octave}`;
}

const SOLFEGE_SHARP = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];
const SOLFEGE_FLAT = ['Dó', 'Réb', 'Ré', 'Mib', 'Mi', 'Fá', 'Solb', 'Sol', 'Láb', 'Lá', 'Sib', 'Si'];

/** Solfège name used in Brazil, e.g. 69 -> "Lá". */
export function solfegeName(midi: number, preferFlats = false): string {
  return (preferFlats ? SOLFEGE_FLAT : SOLFEGE_SHARP)[mod12(Math.round(midi))];
}

/** Fractional MIDI number of a frequency (69.5 = a quarter tone above A4). */
export function frequencyToMidi(frequency: number): number {
  return A4_MIDI + 12 * Math.log2(frequency / A4_FREQUENCY);
}

export function midiToFrequency(midi: number): number {
  return A4_FREQUENCY * 2 ** ((midi - A4_MIDI) / 12);
}

export interface PitchReading {
  /** Fractional MIDI number of the measured frequency. */
  midi: number;
  /** Closest semitone. */
  nearestMidi: number;
  /** Distance to the closest semitone in cents (-50..50). */
  cents: number;
}

export function describeFrequency(frequency: number): PitchReading {
  const midi = frequencyToMidi(frequency);
  const nearestMidi = Math.round(midi);
  return { midi, nearestMidi, cents: (midi - nearestMidi) * 100 };
}

/** Median of a list of numbers (null for an empty list). */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

/** Root mean square of an audio buffer (0 = silence, 1 = full scale). */
export function rootMeanSquare(samples: ArrayLike<number>): number {
  if (samples.length === 0) {
    return 0;
  }
  let sum = 0;
  for (let index = 0; index < samples.length; index += 1) {
    sum += samples[index] * samples[index];
  }
  return Math.sqrt(sum / samples.length);
}
