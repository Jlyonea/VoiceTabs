import { describe, expect, it } from 'vitest';
import { DEMO_SONG_DETAILS } from './demoCatalog';
import { buildDemoCatalog, parseLocalSong } from './localSong';

const SOURCE = `{title: Minha Canção}
{artist: Dupla Teste}
{key: Bb}
{youtube: https://www.youtube.com/watch?v=abcdefghijk}
{youtube_offset: 1500}

{start_of_verse}
[Bb]Primeira [F]linha
[Gm]Segunda
{end_of_verse}
`;

const MELODY = {
  notes: [
	{ startMs: 0, durationMs: 300, midi: 62 },
	{ startMs: 300, durationMs: 300, midi: 65 },
  ],
  timings: [
	{ lineIndex: 1, startMs: 2000, chordTimes: [2000] },
	{ lineIndex: 0, startMs: 0, chordTimes: [0, null] },
  ],
};

describe('parseLocalSong', () => {
  it('reads the song data from the directives', () => {
	const { song, warnings } = parseLocalSong(SOURCE);
	expect(warnings).toEqual([]);
	expect(song).toMatchObject({
	  title: 'Minha Canção',
	  artistName: 'Dupla Teste',
	  originalKey: 'Bb',
	  youtubeVideoId: 'abcdefghijk',
	  youtubeOffsetMs: 1500,
	  melody: null,
	  timings: [],
	});
	expect(song.chordSheet).toBe(SOURCE);
  });

  it('normalizes the key spelling', () => {
	expect(parseLocalSong(SOURCE.replace('{key: Bb}', '{key: A#}')).song.originalKey).toBe('Bb');
  });

  it('accepts chords above the lyrics and takes the key from a "Tom:" line', () => {
	const { song } = parseLocalSong('{title: Outra}\n{artist: Dupla Teste}\n{key: PREENCHER}\nTom: G\n\nG   D\nUma linha');
	expect(song.originalKey).toBe('G');
	expect(song.chordSheet).toBe('{title: Outra}\n{artist: Dupla Teste}\n{key: PREENCHER}\n\n[G]Uma [D]linha');
  });

  it('requires title, artist and a valid key', () => {
	expect(() => parseLocalSong(SOURCE.replace('{title: Minha Canção}', ''))).toThrow(/title/);
	expect(() => parseLocalSong(SOURCE.replace('{artist: Dupla Teste}', '{artist: Admin}'))).toThrow(/artista/);
	expect(() => parseLocalSong(SOURCE.replace('{key: Bb}', '{key: PREENCHER}'))).toThrow(/tom original/);
	expect(() => parseLocalSong(SOURCE.replace('{key: Bb}', ''))).toThrow(/tom original/);
  });

  it('warns about an invalid YouTube link', () => {
	const { song, warnings } = parseLocalSong(SOURCE.replace(/\{youtube: .*\}/, '{youtube: PREENCHER}'));
	expect(song.youtubeVideoId).toBeNull();
	expect(warnings[0]).toMatch(/YouTube/);
  });

  it('uses the pipeline output as melody and timings', () => {
	const { song, warnings } = parseLocalSong(SOURCE, MELODY);
	expect(warnings).toEqual([]);
	expect(song.melody).toHaveLength(2);
	expect(song.timings.map((timing) => timing.lineIndex)).toEqual([0, 1]);
  });

  it('ignores a melody whose timings do not match the sheet', () => {
	const { song, warnings } = parseLocalSong(SOURCE, {
	  ...MELODY,
	  timings: [{ lineIndex: 5, startMs: 0, chordTimes: [] }],
	});
	expect(song.melody).toBeNull();
	expect(song.timings).toEqual([]);
	expect(warnings[0]).toMatch(/pipeline/);
  });
});

describe('buildDemoCatalog', () => {
  it('adds local songs after the demo song with their own ids and slugs', () => {
	const local = parseLocalSong(SOURCE, MELODY).song;
	const catalog = buildDemoCatalog([DEMO_SONG_DETAILS], [local, local]);
	expect(catalog).toHaveLength(2);
	const added = catalog[1];
	expect(added.song.slug).toBe('minha-cancao');
	expect(added.song.artist).toEqual({ id: 1001, name: 'Dupla Teste', slug: 'dupla-teste' });
	expect(added.song.id).toBe(1002);
	expect(added.melodyRange).toEqual({ low: 62, high: 65 });
  });
});
