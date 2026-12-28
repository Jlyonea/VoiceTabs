import { pitchClassName, mod12, parseNoteName } from './notes';

export interface ParsedChord {
  root: number;
  /** Everything after the root, e.g. "m7", "sus4", "7(9)". */
  suffix: string;
  /** Bass pitch class of a slash chord (D/F# -> F#), or null. */
  bass: number | null;
}

// Lazy suffix so "C6/9" keeps "6/9" as the suffix and "D/F#" gets F# as the bass.
const CHORD_PATTERN = /^([A-G][#♯b♭]?)(.*?)(?:\/([A-G][#♯b♭]?))?$/;

/** Parses a chord symbol. Returns null for things that are not chords (e.g. "N.C."). */
export function parseChord(symbol: string): ParsedChord | null {
  const match = CHORD_PATTERN.exec(symbol.trim());
  if (!match) {
    return null;
  }
  const root = parseNoteName(match[1]);
  if (root === null) {
    return null;
  }
  const bass = match[3] ? parseNoteName(match[3]) : null;
  return { root, suffix: match[2], bass };
}

export function formatChord(chord: ParsedChord, preferFlats: boolean): string {
  const root = pitchClassName(chord.root, preferFlats);
  const bass = chord.bass === null ? '' : `/${pitchClassName(chord.bass, preferFlats)}`;
  return `${root}${chord.suffix}${bass}`;
}

/** Transposes a chord symbol; symbols that are not chords are returned unchanged. */
export function transposeChord(symbol: string, semitones: number, preferFlats: boolean): string {
  const chord = parseChord(symbol);
  if (!chord) {
    return symbol;
  }
  return formatChord(
    {
      root: mod12(chord.root + semitones),
      suffix: chord.suffix,
      bass: chord.bass === null ? null : mod12(chord.bass + semitones),
    },
    preferFlats,
  );
}
