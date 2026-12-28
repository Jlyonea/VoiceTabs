import { mod12, parseNoteName, pitchClassName } from './notes';

/** A musical key: tonic pitch class (0 = C) and mode. */
export interface MusicalKey {
  tonic: number;
  minor: boolean;
}

const MAJOR_KEY_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR_KEY_NAMES = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
const FLAT_MAJOR_TONICS = new Set([1, 3, 5, 8, 10]);
const FLAT_MINOR_TONICS = new Set([0, 2, 3, 5, 7, 10]);

/** Parses "G", "Bb", "F#m" or "Am" (the "m" suffix marks a minor key). */
export function parseKey(text: string): MusicalKey | null {
  const match = /^([A-Ga-g][#♯b♭]?)(m)?$/.exec(text.trim());
  if (!match) {
    return null;
  }
  const tonic = parseNoteName(match[1]);
  if (tonic === null) {
    return null;
  }
  return { tonic, minor: Boolean(match[2]) };
}

/** Conventional spelling of the key, e.g. Bb instead of A#, F#m instead of Gbm. */
export function keyName(key: MusicalKey): string {
  const names = key.minor ? MINOR_KEY_NAMES : MAJOR_KEY_NAMES;
  return names[mod12(key.tonic)];
}

/** True when chords in this key are usually written with flats (F, Bb, Dm, Gm...). */
export function keyPrefersFlats(key: MusicalKey): boolean {
  const tonics = key.minor ? FLAT_MINOR_TONICS : FLAT_MAJOR_TONICS;
  return tonics.has(mod12(key.tonic));
}

export function transposeKey(key: MusicalKey, semitones: number): MusicalKey {
  return { tonic: mod12(key.tonic + semitones), minor: key.minor };
}

/** Keeps a semitone offset in the range -5..+6 (the shortest way to reach the same key). */
export function normalizeOffset(semitones: number): number {
  const value = mod12(Math.round(semitones));
  return value > 6 ? value - 12 : value;
}

/** Shortest offset that turns one key into the other (same mode assumed). */
export function offsetBetweenKeys(from: MusicalKey, to: MusicalKey): number {
  return normalizeOffset(to.tonic - from.tonic);
}

/** The 12 keys with the same mode as the given key, starting at C. */
export function keysWithSameMode(key: MusicalKey): MusicalKey[] {
  return Array.from({ length: 12 }, (_, tonic) => ({ tonic, minor: key.minor }));
}

/** Tonic note name in the key's own spelling (used to label notes inside the key). */
export function tonicName(key: MusicalKey): string {
  return pitchClassName(key.tonic, keyPrefersFlats(key));
}
