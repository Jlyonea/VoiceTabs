import { describe, expect, it } from 'vitest';
import { createPitchFrame, isVoiced, PitchSmoother } from './pitchAnalysis';

describe('isVoiced', () => {
  it('accepts a clear sung note', () => {
    expect(isVoiced(220, 0.95, 0.05)).toBe(true);
  });

  it('rejects noisy, quiet or out-of-range frames', () => {
    expect(isVoiced(220, 0.5, 0.05)).toBe(false);
    expect(isVoiced(220, 0.95, 0.001)).toBe(false);
    expect(isVoiced(40, 0.95, 0.05)).toBe(false);
    expect(isVoiced(2000, 0.95, 0.05)).toBe(false);
    expect(isVoiced(Number.NaN, 0.95, 0.05)).toBe(false);
  });
});

describe('createPitchFrame', () => {
  it('converts the frequency to MIDI only when voiced', () => {
    expect(createPitchFrame(440, 0.97, 0.1, 23).midi).toBeCloseTo(69, 6);
    expect(createPitchFrame(440, 0.2, 0.1, 23).midi).toBeNull();
  });
});

describe('PitchSmoother', () => {
  it('removes an isolated octave jump', () => {
    const smoother = new PitchSmoother();
    smoother.push(60);
    smoother.push(60.1);
    expect(smoother.push(72)).toBeCloseTo(60.1, 6);
  });

  it('keeps short gaps but resets after a pause', () => {
    const smoother = new PitchSmoother(3, 2);
    smoother.push(60);
    smoother.push(60);
    expect(smoother.push(null)).toBeNull();
    expect(smoother.push(64)).toBe(60);
    smoother.push(null);
    smoother.push(null);
    expect(smoother.push(67)).toBe(67);
  });
});
