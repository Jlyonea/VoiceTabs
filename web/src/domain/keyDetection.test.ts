import { describe, expect, it } from 'vitest';
import {
  correlation,
  detectKeyOffset,
  melodyFitsRange,
  melodyHistogram,
  shiftHistogram,
  vocalRange,
  voiceHistogram,
  type VoiceFrame,
} from './keyDetection';
import { parseKey } from './keys';
import type { MelodyNote } from './melody';

// Traditional melody (public domain) in C major, one bar per line.
const MELODY_MIDI = [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60, 67, 67, 65, 65, 64, 64, 62];
const MELODY: MelodyNote[] = MELODY_MIDI.map((midi, position) => ({
  startMs: position * 500,
  durationMs: 500,
  midi,
}));

function sing(offset: number, octave = 0, detune = 0): VoiceFrame[] {
  return MELODY.flatMap((note) =>
    Array.from({ length: 25 }, () => ({ midi: note.midi + offset + octave * 12 + detune, weight: 20 })),
  );
}

describe('keyDetection', () => {
  it('builds normalized histograms', () => {
    const histogram = melodyHistogram(MELODY);
    expect(histogram.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 6);
    expect(histogram[7]).toBeGreaterThan(histogram[11]);
    expect(voiceHistogram([])).toEqual(Array(12).fill(0));
  });

  it('shifts histograms up by semitones', () => {
    const histogram = Array(12).fill(0);
    histogram[0] = 1;
    expect(shiftHistogram(histogram, 3)[3]).toBe(1);
    expect(shiftHistogram(histogram, -1)[11]).toBe(1);
  });

  it('computes pearson correlation', () => {
    expect(correlation([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 6);
    expect(correlation([1, 1, 1], [1, 2, 3])).toBe(0);
  });

  it('finds the key the user sang using the melody', () => {
    const result = detectKeyOffset({ frames: sing(-3), originalKey: parseKey('C')!, melody: MELODY });
    expect(result.offset).toBe(-3);
    expect(result.method).toBe('melody');
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it('ignores the octave and small detuning of the voice', () => {
    const result = detectKeyOffset({ frames: sing(4, -1, 0.3), originalKey: parseKey('C')!, melody: MELODY });
    expect(result.offset).toBe(4);
  });

  it('falls back to key profiles without a melody', () => {
    const result = detectKeyOffset({ frames: sing(2), originalKey: parseKey('C')!, melody: null });
    expect(result.method).toBe('key-profile');
    expect(result.offset).toBe(2);
  });

  it('reports zero confidence without singing', () => {
    const result = detectKeyOffset({ frames: [], originalKey: parseKey('C')!, melody: MELODY });
    expect(result.confidence).toBe(0);
    expect(result.vocalRange).toBeNull();
  });

  it('measures the vocal range and checks if the melody fits', () => {
    const range = vocalRange(sing(0, -1));
    expect(range).toEqual({ low: 48, high: 55 });
    expect(melodyFitsRange({ low: 60, high: 69 }, 0, range!)).toBe(true);
    expect(melodyFitsRange({ low: 55, high: 79 }, 0, range!)).toBe(false);
  });
});
