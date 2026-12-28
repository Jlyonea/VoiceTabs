import { describe, expect, it } from 'vitest';
import { lineChords, parseChordPro, sheetLines } from '../domain/chordpro';
import { melodyRange } from '../domain/melody';
import { DEMO_MELODY, DEMO_SONG_DETAILS, DEMO_TIMINGS } from './demoCatalog';

describe('demo catalog', () => {
  const sheet = parseChordPro(DEMO_SONG_DETAILS.chordSheet);
  const lines = sheetLines(sheet);

  it('has one timing per content line', () => {
    expect(DEMO_TIMINGS.map((timing) => timing.lineIndex)).toEqual(lines.map((line) => line.index));
  });

  it('has one chord time per chord of each line', () => {
    for (const timing of DEMO_TIMINGS) {
      expect(timing.chordTimes).toHaveLength(lineChords(lines[timing.lineIndex]).length);
    }
  });

  it('declares the real melody range', () => {
    expect(DEMO_SONG_DETAILS.melodyRange).toEqual(melodyRange(DEMO_MELODY));
  });

  it('keeps the notes ordered and without overlaps', () => {
    for (let i = 1; i < DEMO_MELODY.length; i += 1) {
      const previous = DEMO_MELODY[i - 1];
      expect(DEMO_MELODY[i].startMs).toBeGreaterThanOrEqual(previous.startMs + previous.durationMs);
    }
  });
});
