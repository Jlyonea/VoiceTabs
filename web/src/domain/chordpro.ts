import { transposeChord } from './chords';

/**
 * Chord sheet in a ChordPro subset:
 * - chords inline in brackets: "[G]Letra [D]aqui";
 * - sections: {start_of_verse: label} ... {end_of_verse} (also chorus and bridge, and the short forms sov/eov, soc/eoc, sob/eob);
 * - comments shown to the reader: {comment: text} or {c: text};
 * - lines starting with "#" are ignored; other directives ({title}, {key}...) are ignored.
 *
 * Content lines (lyrics or chords only) receive a sequential index used by the synced timings.
 * The same rule is implemented by the Python pipeline (see docs/chord-format.md).
 */

export type SectionKind = 'verse' | 'chorus' | 'bridge' | 'none';

export interface ChordSegment {
  chord: string | null;
  text: string;
}

export interface SheetLine {
  index: number;
  kind: 'lyrics' | 'chords';
  segments: ChordSegment[];
}

export type SheetItem =
  | { type: 'line'; line: SheetLine }
  | { type: 'comment'; text: string }
  | { type: 'blank' };

export interface SheetSection {
  kind: SectionKind;
  label: string | null;
  items: SheetItem[];
}

export interface ChordSheet {
  sections: SheetSection[];
  /** Number of content lines (lyrics or chords only). */
  lineCount: number;
}

const DIRECTIVE_PATTERN = /^\s*\{\s*([A-Za-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/;
const CHORD_TOKEN_PATTERN = /\[([^\]]*)\]/g;

const SECTION_STARTS: Record<string, SectionKind> = {
  start_of_verse: 'verse',
  sov: 'verse',
  start_of_chorus: 'chorus',
  soc: 'chorus',
  start_of_bridge: 'bridge',
  sob: 'bridge',
};

const SECTION_ENDS = new Set(['end_of_verse', 'eov', 'end_of_chorus', 'eoc', 'end_of_bridge', 'eob']);
const COMMENT_DIRECTIVES = new Set(['comment', 'c', 'comment_italic', 'ci']);

export function parseContentSegments(line: string): ChordSegment[] {
  const segments: ChordSegment[] = [];
  let lastIndex = 0;
  let currentChord: string | null = null;
  for (const match of line.matchAll(CHORD_TOKEN_PATTERN)) {
    const text = line.slice(lastIndex, match.index);
    if (currentChord !== null || text.length > 0) {
      segments.push({ chord: currentChord, text });
    }
    currentChord = match[1].trim();
    lastIndex = (match.index ?? 0) + match[0].length;
  }
  const rest = line.slice(lastIndex);
  if (currentChord !== null || rest.length > 0) {
    segments.push({ chord: currentChord, text: rest });
  }
  return segments;
}

export function parseChordPro(source: string): ChordSheet {
  const sections: SheetSection[] = [];
  let current: SheetSection = { kind: 'none', label: null, items: [] };
  let lineIndex = 0;

  const closeCurrent = () => {
    if (current.items.some((item) => item.type !== 'blank')) {
      sections.push(current);
    }
  };

  for (const rawLine of source.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.replace(/\s+$/, '');
    if (line.trimStart().startsWith('#')) {
      continue;
    }

    const directive = DIRECTIVE_PATTERN.exec(line);
    if (directive) {
      const name = directive[1].toLowerCase();
      const value = directive[2]?.trim() || null;
      if (name in SECTION_STARTS) {
        closeCurrent();
        current = { kind: SECTION_STARTS[name], label: value, items: [] };
      } else if (SECTION_ENDS.has(name)) {
        closeCurrent();
        current = { kind: 'none', label: null, items: [] };
      } else if (COMMENT_DIRECTIVES.has(name) && value) {
        current.items.push({ type: 'comment', text: value });
      }
      continue;
    }

    if (line.trim().length === 0) {
      current.items.push({ type: 'blank' });
      continue;
    }

    const segments = parseContentSegments(line);
    const hasLyrics = segments.some((segment) => segment.text.trim().length > 0);
    current.items.push({
      type: 'line',
      line: { index: lineIndex, kind: hasLyrics ? 'lyrics' : 'chords', segments },
    });
    lineIndex += 1;
  }
  closeCurrent();

  return { sections, lineCount: lineIndex };
}

/** All content lines in order. */
export function sheetLines(sheet: ChordSheet): SheetLine[] {
  return sheet.sections.flatMap((section) =>
    section.items.flatMap((item) => (item.type === 'line' ? [item.line] : [])),
  );
}

/** Lyrics of a line without chords, with whitespace collapsed. */
export function lineLyrics(line: SheetLine): string {
  return line.segments
    .map((segment) => segment.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export function lineChords(line: SheetLine): string[] {
  return line.segments.flatMap((segment) => (segment.chord ? [segment.chord] : []));
}

/** Distinct chords of the sheet in order of appearance. */
export function sheetChords(sheet: ChordSheet): string[] {
  return [...new Set(sheetLines(sheet).flatMap(lineChords))];
}

export function transposeSheet(sheet: ChordSheet, semitones: number, preferFlats: boolean): ChordSheet {
  return {
    lineCount: sheet.lineCount,
    sections: sheet.sections.map((section) => ({
      ...section,
      items: section.items.map((item) =>
        item.type === 'line'
          ? {
              type: 'line',
              line: {
                ...item.line,
                segments: item.line.segments.map((segment) => ({
                  chord: segment.chord === null ? null : transposeChord(segment.chord, semitones, preferFlats),
                  text: segment.text,
                })),
              },
            }
          : item,
      ),
    })),
  };
}
