import { mod12 } from './notes';
import { normalizeOffset, type MusicalKey } from './keys';
import type { MelodyNote, NoteRange } from './melody';

/**
 * "Descobrir meu tom": the user sings the song a cappella in the key that feels natural.
 * The pitch-class histogram of the voice is compared with the reference melody shifted by
 * each of the 12 possible offsets; without a melody, Krumhansl key profiles of the song key are used.
 */

/** A voiced pitch measurement; weight is usually the frame duration. */
export interface VoiceFrame {
  midi: number;
  weight: number;
}

export interface ShiftScore {
  /** Semitones from the original key (-5..+6). */
  offset: number;
  score: number;
}

export interface KeyDetectionResult {
  offset: number;
  /** 0..1, how clearly the best offset beats the second best (and enough singing). */
  confidence: number;
  scores: ShiftScore[];
  voicedMs: number;
  /** Comfortable range of the singer (10th to 90th percentile), or null without data. */
  vocalRange: NoteRange | null;
  /** Whether the transposed melody fits the singer's range in some octave (null when unknown). */
  fitsRange: boolean | null;
  method: 'melody' | 'key-profile';
}

/** Recommended amount of singing for a reliable result. */
export const RECOMMENDED_VOICED_MS = 15000;
export const MINIMUM_VOICED_MS = 5000;

const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const OFFSETS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
const RANGE_TOLERANCE = 2;

export function emptyHistogram(): number[] {
  return Array.from({ length: 12 }, () => 0);
}

function normalize(histogram: number[]): number[] {
  const total = histogram.reduce((sum, value) => sum + value, 0);
  return total > 0 ? histogram.map((value) => value / total) : histogram;
}

export function voiceHistogram(frames: readonly VoiceFrame[]): number[] {
  const histogram = emptyHistogram();
  for (const frame of frames) {
    histogram[mod12(Math.round(frame.midi))] += frame.weight;
  }
  return normalize(histogram);
}

export function melodyHistogram(notes: readonly MelodyNote[]): number[] {
  const histogram = emptyHistogram();
  for (const note of notes) {
    histogram[mod12(Math.round(note.midi))] += note.durationMs;
  }
  return normalize(histogram);
}

/** Moves every bin up by the given number of semitones. */
export function shiftHistogram(histogram: readonly number[], semitones: number): number[] {
  const shifted = emptyHistogram();
  histogram.forEach((value, pitchClass) => {
    shifted[mod12(pitchClass + semitones)] = value;
  });
  return shifted;
}

/** Pearson correlation (0 when one side is flat). */
export function correlation(a: readonly number[], b: readonly number[]): number {
  const meanA = a.reduce((sum, value) => sum + value, 0) / a.length;
  const meanB = b.reduce((sum, value) => sum + value, 0) / b.length;
  let numerator = 0;
  let sumA = 0;
  let sumB = 0;
  for (let index = 0; index < a.length; index += 1) {
    const da = a[index] - meanA;
    const db = b[index] - meanB;
    numerator += da * db;
    sumA += da * da;
    sumB += db * db;
  }
  const denominator = Math.sqrt(sumA * sumB);
  return denominator === 0 ? 0 : numerator / denominator;
}

/** Scores each offset of the reference histogram against the voice; best first. */
export function scoreOffsets(voice: readonly number[], reference: readonly number[]): ShiftScore[] {
  return OFFSETS.map((offset) => ({ offset, score: correlation(voice, shiftHistogram(reference, offset)) })).sort(
    (a, b) => b.score - a.score || Math.abs(a.offset) - Math.abs(b.offset),
  );
}

export function keyProfile(key: MusicalKey): number[] {
  return shiftHistogram(key.minor ? MINOR_PROFILE : MAJOR_PROFILE, key.tonic);
}

/** Comfortable range of the singer: 10th to 90th percentile of the sung notes. */
export function vocalRange(frames: readonly VoiceFrame[]): NoteRange | null {
  if (frames.length === 0) {
    return null;
  }
  const sorted = frames.map((frame) => frame.midi).sort((a, b) => a - b);
  const at = (ratio: number) => sorted[Math.min(sorted.length - 1, Math.floor(ratio * sorted.length))];
  return { low: Math.round(at(0.1)), high: Math.round(at(0.9)) };
}

/** Whether the melody, moved by the offset, fits the range in some octave. */
export function melodyFitsRange(melody: NoteRange, offset: number, range: NoteRange): boolean {
  for (let octave = -3; octave <= 3; octave += 1) {
    const low = melody.low + offset + octave * 12;
    const high = melody.high + offset + octave * 12;
    if (low >= range.low - RANGE_TOLERANCE && high <= range.high + RANGE_TOLERANCE) {
      return true;
    }
  }
  return false;
}

export interface DetectKeyInput {
  frames: readonly VoiceFrame[];
  originalKey: MusicalKey;
  melody?: readonly MelodyNote[] | null;
  melodyNoteRange?: NoteRange | null;
}

export function detectKeyOffset(input: DetectKeyInput): KeyDetectionResult {
  const voicedMs = input.frames.reduce((sum, frame) => sum + frame.weight, 0);
  const voice = voiceHistogram(input.frames);
  const hasMelody = Boolean(input.melody && input.melody.length > 0);
  const reference = hasMelody ? melodyHistogram(input.melody!) : keyProfile(input.originalKey);
  const range = vocalRange(input.frames);
  const melodyNoteRange = input.melodyNoteRange ?? null;

  let scores = scoreOffsets(voice, reference);

  // Near ties (e.g. relative keys) are broken by the vocal range when it is known.
  if (range && melodyNoteRange) {
    const best = scores[0].score;
    const tied = scores.filter((entry) => best - entry.score < 0.02);
    const fitting = tied.find((entry) => melodyFitsRange(melodyNoteRange, entry.offset, range));
    if (fitting && fitting !== scores[0]) {
      scores = [fitting, ...scores.filter((entry) => entry !== fitting)];
    }
  }

  const [best, second] = scores;
  const separation = Math.max(0, Math.min(1, (best.score - (second?.score ?? 0)) / 0.25));
  const amount = Math.min(1, voicedMs / RECOMMENDED_VOICED_MS);
  const offset = normalizeOffset(best.offset);

  return {
    offset,
    confidence: voicedMs === 0 ? 0 : separation * amount,
    scores,
    voicedMs,
    vocalRange: range,
    fitsRange: range && melodyNoteRange ? melodyFitsRange(melodyNoteRange, offset, range) : null,
    method: hasMelody ? 'melody' : 'key-profile',
  };
}
