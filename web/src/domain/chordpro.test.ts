import { describe, expect, it } from 'vitest';
import fixture from '../../../docs/fixtures/chordpro-lines.json';
import { lineChords, lineLyrics, parseChordPro, sheetChords, sheetLines, transposeSheet } from './chordpro';

describe('chordpro', () => {
  it('produces the content lines of the shared fixture', () => {
    const sheet = parseChordPro(fixture.source);
    const lines = sheetLines(sheet).map((line) => ({
      index: line.index,
      kind: line.kind,
      lyrics: lineLyrics(line),
      chords: lineChords(line),
    }));
    expect(lines).toEqual(fixture.lines);
    expect(sheet.lineCount).toBe(fixture.lines.length);
  });

  it('groups lines into labelled sections and keeps comments', () => {
    const sheet = parseChordPro(fixture.source);
    expect(sheet.sections.map((section) => [section.kind, section.label])).toEqual([
      ['verse', 'Intro'],
      ['verse', 'Parte 1'],
      ['none', null],
      ['chorus', null],
    ]);
    expect(sheet.sections[2].items).toContainEqual({ type: 'comment', text: 'Repete duas vezes' });
  });

  it('keeps the text before the first chord in its own segment', () => {
    const [line] = sheetLines(parseChordPro('Eu [G]canto'));
    expect(line.segments).toEqual([
      { chord: null, text: 'Eu ' },
      { chord: 'G', text: 'canto' },
    ]);
  });

  it('handles windows line endings', () => {
    expect(parseChordPro('[C]a\r\n[G]b\r\n').lineCount).toBe(2);
  });

  it('transposes every chord and keeps the lyrics', () => {
    const sheet = transposeSheet(parseChordPro('[C]Do [G7/B]re'), 2, false);
    const [line] = sheetLines(sheet);
    expect(lineChords(line)).toEqual(['D', 'A7/C#']);
    expect(lineLyrics(line)).toBe('Do re');
  });

  it('lists distinct chords in order of appearance', () => {
    expect(sheetChords(parseChordPro('[C]a [G]b\n[C]c [Am]d'))).toEqual(['C', 'G', 'Am']);
  });
});
