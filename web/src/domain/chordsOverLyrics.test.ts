import { describe, expect, it } from 'vitest';
import fixture from '../../../docs/fixtures/chords-over-lyrics.json';
import { lineChords, lineLyrics, parseChordPro, sheetLines } from './chordpro';
import { chordsOverLyricsToChordPro, isChordToken } from './chordsOverLyrics';

describe('isChordToken', () => {
  it('accepts common chord symbols', () => {
	for (const chord of ['C', 'Am', 'F#m7(b5)', 'G7/B', 'D/F#', 'C6/9', 'E7+', 'A4', 'C7M', 'Dsus4', 'Bº', 'Ebmaj7', 'Gadd9']) {
	  expect(isChordToken(chord), chord).toBe(true);
	}
  });

  it('rejects lyrics words', () => {
	for (const word of ['Agora', 'Eu', 'Do', 'Amor', 'Fé', 'Bem', 'Cada', 'Dia']) {
	  expect(isChordToken(word), word).toBe(false);
	}
  });
});

describe('chordsOverLyricsToChordPro', () => {
  // Shared with the Python pipeline, which must convert local songs the same way.
  it.each(fixture.cases)('$name', ({ input, source, detectedKey }) => {
	expect(chordsOverLyricsToChordPro(input)).toEqual({ source, detectedKey });
  });

  it('produces a sheet the parser reads', () => {
	const { source } = chordsOverLyricsToChordPro('C          G\nPrimeira linha\nAm\nSegunda');
	const lines = sheetLines(parseChordPro(source));
	expect(lines.map(lineLyrics)).toEqual(['Primeira linha', 'Segunda']);
	expect(lines.map(lineChords)).toEqual([['C', 'G'], ['Am']]);
  });
});
