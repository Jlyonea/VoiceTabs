import { describe, expect, it } from 'vitest';
import type { MelodyNote } from './melody';
import { melodyRange, parseMelodyNotes } from './melody';
import {
  addTuningFrame,
  averageAbsCents,
  emptyTuningStats,
  nextNoteAfter,
  noteAt,
  octaveFoldedCents,
  tuningAccuracy,
  tuningDirection,
} from './tuning';
import {
  activeChordAt,
  activeTimingAt,
  internalPlaybackLengthMs,
  melodyTimeFromVideo,
  sortTimings,
  type LineTiming,
} from './sync';

const NOTES: MelodyNote[] = [
  { startMs: 1000, durationMs: 500, midi: 60 },
  { startMs: 1500, durationMs: 300, midi: 62 },
  { startMs: 2500, durationMs: 600, midi: 64 },
];

describe('melody', () => {
  it('validates and sorts notes', () => {
    const notes = parseMelodyNotes([
      { startMs: 500, durationMs: 100, midi: 62 },
      { startMs: 0, durationMs: 100, midi: 60 },
    ]);
    expect(notes.map((note) => note.midi)).toEqual([60, 62]);
  });

  it('rejects notes in the wrong format', () => {
    expect(() => parseMelodyNotes({})).toThrow();
    expect(() => parseMelodyNotes([{ startMs: 0, durationMs: 0, midi: 60 }])).toThrow(/Nota 1/);
  });

  it('computes the range', () => {
    expect(melodyRange(NOTES)).toEqual({ low: 60, high: 64 });
    expect(melodyRange([])).toBeNull();
  });
});

describe('tuning', () => {
  it('finds the expected note after the attack', () => {
    expect(noteAt(NOTES, 999)).toBeNull();
    expect(noteAt(NOTES, 1050)).toBeNull();
    expect(noteAt(NOTES, 1100)?.midi).toBe(60);
    expect(noteAt(NOTES, 1700)?.midi).toBe(62);
    expect(noteAt(NOTES, 2000)).toBeNull();
    expect(noteAt(NOTES, 4000)).toBeNull();
  });

  it('finds the next note', () => {
    expect(nextNoteAfter(NOTES, 1600)?.midi).toBe(64);
    expect(nextNoteAfter(NOTES, 3000)).toBeNull();
  });

  it('ignores the octave when comparing', () => {
    expect(octaveFoldedCents(48.2, 60)).toBeCloseTo(20, 6);
    expect(octaveFoldedCents(71.5, 60)).toBeCloseTo(-50, 6);
    expect(octaveFoldedCents(59, 60)).toBeCloseTo(-100, 6);
  });

  it('tells the singer to go up when flat and down when sharp', () => {
    expect(tuningDirection(-45)).toBe('go-up');
    expect(tuningDirection(45)).toBe('go-down');
    expect(tuningDirection(25)).toBe('in-tune');
  });

  it('accumulates accuracy statistics', () => {
    let stats = emptyTuningStats();
    stats = addTuningFrame(stats, 10);
    stats = addTuningFrame(stats, -50);
    stats = addTuningFrame(stats, 0);
    stats = addTuningFrame(stats, 100);
    expect(tuningAccuracy(stats)).toBe(50);
    expect(averageAbsCents(stats)).toBe(40);
    expect(tuningAccuracy(emptyTuningStats())).toBe(0);
  });
});

describe('sync', () => {
  const timings: LineTiming[] = sortTimings([
    { lineIndex: 2, startMs: 5000, chordTimes: [5000, null, 6000] },
    { lineIndex: 1, startMs: 2000, chordTimes: [2000] },
  ]);

  it('converts video time with the offset', () => {
    expect(melodyTimeFromVideo(4500, 3000)).toBe(1500);
  });

  it('finds the active line', () => {
    expect(activeTimingAt(timings, 1000)).toBeNull();
    expect(activeTimingAt(timings, 2000)?.lineIndex).toBe(1);
    expect(activeTimingAt(timings, 9000)?.lineIndex).toBe(2);
  });

  it('finds the active chord skipping unknown times', () => {
    expect(activeChordAt(timings[1], 4000)).toBeNull();
    expect(activeChordAt(timings[1], 5500)).toBe(0);
    expect(activeChordAt(timings[1], 6100)).toBe(2);
  });

  it('computes the length used by the internal clock', () => {
    expect(internalPlaybackLengthMs(NOTES, [])).toBe(3100 + 2000);
    expect(internalPlaybackLengthMs(null, timings)).toBe(5000 + 4000 + 2000);
    expect(internalPlaybackLengthMs(null, [])).toBeNull();
  });
});
