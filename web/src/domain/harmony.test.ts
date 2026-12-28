import { describe, expect, it } from 'vitest';
import { parseChord, transposeChord } from './chords';
import { keyName, keyPrefersFlats, keysWithSameMode, normalizeOffset, offsetBetweenKeys, parseKey, transposeKey } from './keys';
import { isEasyKey, suggestCapo } from './capo';

describe('chords', () => {
  it('parses root, suffix and slash bass', () => {
    expect(parseChord('Am7')).toEqual({ root: 9, suffix: 'm7', bass: null });
    expect(parseChord('D/F#')).toEqual({ root: 2, suffix: '', bass: 6 });
    expect(parseChord('C6/9')).toEqual({ root: 0, suffix: '6/9', bass: null });
    expect(parseChord('N.C.')).toBeNull();
  });

  it('transposes a slash chord up two semitones', () => {
    expect(transposeChord('D/F#', 2, false)).toBe('E/G#');
  });

  it('uses flats when the target key prefers them', () => {
    expect(transposeChord('A7', 1, true)).toBe('Bb7');
    expect(transposeChord('A7', 1, false)).toBe('A#7');
  });

  it('keeps symbols that are not chords', () => {
    expect(transposeChord('N.C.', 3, false)).toBe('N.C.');
  });
});

describe('keys', () => {
  it('parses major and minor keys', () => {
    expect(parseKey('G')).toEqual({ tonic: 7, minor: false });
    expect(parseKey('F#m')).toEqual({ tonic: 6, minor: true });
    expect(parseKey('Bbm')).toEqual({ tonic: 10, minor: true });
    expect(parseKey('X')).toBeNull();
  });

  it('spells keys conventionally', () => {
    expect(keyName({ tonic: 10, minor: false })).toBe('Bb');
    expect(keyName({ tonic: 6, minor: false })).toBe('F#');
    expect(keyName({ tonic: 1, minor: true })).toBe('C#m');
  });

  it('knows which keys use flats', () => {
    expect(keyPrefersFlats(parseKey('F')!)).toBe(true);
    expect(keyPrefersFlats(parseKey('Dm')!)).toBe(true);
    expect(keyPrefersFlats(parseKey('E')!)).toBe(false);
    expect(keyPrefersFlats(parseKey('F#m')!)).toBe(false);
  });

  it('transposes and measures offsets the short way', () => {
    expect(transposeKey(parseKey('A')!, 3)).toEqual({ tonic: 0, minor: false });
    expect(normalizeOffset(7)).toBe(-5);
    expect(normalizeOffset(-7)).toBe(5);
    expect(normalizeOffset(6)).toBe(6);
    expect(offsetBetweenKeys(parseKey('G')!, parseKey('E')!)).toBe(-3);
  });

  it('lists the 12 keys of the same mode', () => {
    const keys = keysWithSameMode(parseKey('Em')!);
    expect(keys).toHaveLength(12);
    expect(keys.every((key) => key.minor)).toBe(true);
  });
});

describe('capo', () => {
  it('needs no capo for easy keys', () => {
    expect(isEasyKey(parseKey('G')!)).toBe(true);
    expect(suggestCapo(parseKey('Am')!)).toEqual({ capo: 0, shapeKey: { tonic: 9, minor: true } });
  });

  it('suggests capo 1 with E shapes for F', () => {
    expect(suggestCapo(parseKey('F')!)).toEqual({ capo: 1, shapeKey: { tonic: 4, minor: false } });
  });

  it('suggests capo 1 with C shapes for Db and capo 2 with Am shapes for Bm', () => {
    expect(suggestCapo(parseKey('Db')!).capo).toBe(1);
    expect(suggestCapo(parseKey('Bm')!)).toEqual({ capo: 2, shapeKey: { tonic: 9, minor: true } });
  });
});
