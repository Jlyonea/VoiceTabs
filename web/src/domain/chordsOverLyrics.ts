import { parseKey, keyName } from './keys';

/**
 * Converts a chord sheet written with the chords on the line above the lyrics (the common format of
 * chord sites) to the ChordPro subset used by the site. Lines already in ChordPro pass through unchanged.
 *
 * - "Tom: G" lines are removed and returned as the detected key;
 * - "[Intro]", "[Refrão]"... become {comment: ...}; "[Intro] G D" also keeps the chords;
 * - tablature lines ("E|--3--|") are removed;
 * - a chord line followed by a lyrics line is merged into it, keeping the chord columns.
 */
export interface ChordsOverLyricsResult {
  source: string;
  /** Key found in a "Tom: X" line, or null. */
  detectedKey: string | null;
}

// Stricter than parseChord: only symbols that look like chords, so lyrics ("Agora", "Eu") are not taken as chords.
const STRICT_CHORD_PATTERN =
  /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\+|-|\d|\(|\)|#|b|\/(?=\d))*(?:\/[A-G][#b]?)?$/;
const REPEAT_MARK_PATTERN = /^\(?\d+\s*[xX]\)?$|^[xX]\d+$|^\|+$/;
const KEY_LINE_PATTERN = /^\s*tom\s*:\s*([A-G][#b]?m?)(?![\w#])/i;
const LABEL_LINE_PATTERN = /^\s*\[([^\]]+)\]\s*(.*)$/;
const TAB_LINE_PATTERN = /^\s*[A-Ga-g]?\s*\|[-0-9|hpbrxX/\\~^.()\s]*$/;
const DIRECTIVE_PATTERN = /^\s*\{.*\}\s*$/;

export function isChordToken(token: string): boolean {
  return STRICT_CHORD_PATTERN.test(token);
}

interface PlacedChord {
  column: number;
  token: string;
}

function chordLine(line: string): PlacedChord[] | null {
  const tokens = [...line.matchAll(/\S+/g)];
  const placed: PlacedChord[] = [];
  for (const match of tokens) {
	if (isChordToken(match[0])) {
	  placed.push({ column: match.index ?? 0, token: `[${match[0]}]` });
	} else if (REPEAT_MARK_PATTERN.test(match[0])) {
	  placed.push({ column: match.index ?? 0, token: match[0] });
	} else {
	  return null;
	}
  }
  return placed.some((item) => item.token.startsWith('[')) ? placed : null;
}

function isLyricsLine(line: string): boolean {
  return (
	line.trim().length > 0 &&
	!line.trimStart().startsWith('#') &&
	!DIRECTIVE_PATTERN.test(line) &&
	!LABEL_LINE_PATTERN.test(line) &&
	!TAB_LINE_PATTERN.test(line) &&
	!line.includes('[') &&
	chordLine(line) === null
  );
}

function chordsOnly(placed: PlacedChord[]): string {
  return placed.map((item) => item.token).join('  ');
}

function mergeChords(placed: PlacedChord[], lyrics: string): string {
  let result = lyrics.padEnd(Math.max(...placed.map((item) => item.column)), ' ');
  for (const item of [...placed].reverse()) {
	result = `${result.slice(0, item.column)}${item.token}${result.slice(item.column)}`;
  }
  return result.replace(/\s+$/, '');
}

export function chordsOverLyricsToChordPro(text: string): ChordsOverLyricsResult {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const output: string[] = [];
  let detectedKey: string | null = null;

  for (let index = 0; index < lines.length; index += 1) {
	let line = lines[index];

	const keyMatch = KEY_LINE_PATTERN.exec(line);
	if (keyMatch) {
	  const key = parseKey(keyMatch[1]);
	  if (key) {
		detectedKey ??= keyName(key);
		continue;
	  }
	}

	if (TAB_LINE_PATTERN.test(line)) {
	  continue;
	}

	const label = LABEL_LINE_PATTERN.exec(line);
	if (label && !isChordToken(label[1].trim())) {
	  output.push(`{comment: ${label[1].trim()}}`);
	  if (!label[2].trim()) {
		continue;
	  }
	  line = label[2];
	}

	const placed = line.includes('[') ? null : chordLine(line);
	if (!placed) {
	  output.push(line);
	  continue;
	}
	const next = lines[index + 1];
	if (next !== undefined && isLyricsLine(next)) {
	  output.push(mergeChords(placed, next.replace(/\t/g, '    ')));
	  index += 1;
	} else {
	  output.push(chordsOnly(placed));
	}
  }

  return { source: output.join('\n'), detectedKey };
}
