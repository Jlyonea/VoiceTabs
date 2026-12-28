import { describe, expect, it } from 'vitest';
import {
  describeFrequency,
  frequencyToMidi,
  median,
  midiToFrequency,
  midiToNoteName,
  mod12,
  parseNoteName,
  pitchClassName,
  rootMeanSquare,
  solfegeName,
} from './notes';

describe('notes', () => {
  it('names notes in solfège', () => {
    expect(solfegeName(60)).toBe('Dó');
    expect(solfegeName(69)).toBe('Lá');
    expect(solfegeName(70)).toBe('Lá#');
    expect(solfegeName(70, true)).toBe('Sib');
    expect(solfegeName(59.6)).toBe('Dó');
  });

  it('keeps pitch classes positive', () => {
    expect(mod12(-1)).toBe(11);
    expect(mod12(14)).toBe(2);
  });

  it('parses sharps, flats and unicode accidentals', () => {
    expect(parseNoteName('C')).toBe(0);
    expect(parseNoteName('F#')).toBe(6);
    expect(parseNoteName('Bb')).toBe(10);
    expect(parseNoteName('C♯')).toBe(1);
    expect(parseNoteName('Cb')).toBe(11);
    expect(parseNoteName('H')).toBeNull();
  });

  it('names pitch classes with sharps or flats', () => {
    expect(pitchClassName(10)).toBe('A#');
    expect(pitchClassName(10, true)).toBe('Bb');
  });

  it('converts between frequency and midi', () => {
    expect(frequencyToMidi(440)).toBeCloseTo(69, 6);
    expect(frequencyToMidi(261.6256)).toBeCloseTo(60, 3);
    expect(midiToFrequency(81)).toBeCloseTo(880, 6);
  });

  it('describes a slightly sharp A4 in cents', () => {
    const reading = describeFrequency(midiToFrequency(69.2));
    expect(reading.nearestMidi).toBe(69);
    expect(reading.cents).toBeCloseTo(20, 6);
  });

  it('formats note names with octave', () => {
    expect(midiToNoteName(60)).toBe('C4');
    expect(midiToNoteName(70, true)).toBe('Bb4');
    expect(midiToNoteName(47)).toBe('B2');
  });

  it('computes the median', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('computes the root mean square of a buffer', () => {
    expect(rootMeanSquare([])).toBe(0);
    expect(rootMeanSquare([1, -1, 1, -1])).toBe(1);
    expect(rootMeanSquare(new Float32Array([0, 0]))).toBe(0);
  });
});
