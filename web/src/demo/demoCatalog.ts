import type { Artist, SongDetails } from '../api/types';
import type { MelodyNote } from '../domain/melody';
import type { LineTiming } from '../domain/sync';

/**
 * Local catalog used when Supabase is not configured (same content as supabase/seed.sql).
 * Traditional melody (public domain); the lyrics are the names of the notes.
 */

const BEAT_MS = 600;
const FIRST_LINE_MS = 3600;
const LINE_MS = 4800;

const LINE_MELODIES = [
  [60, 60, 67, 67, 69, 69, 67],
  [65, 65, 64, 64, 62, 62, 60],
  [67, 67, 65, 65, 64, 64, 62],
  [67, 67, 65, 65, 64, 64, 62],
  [60, 60, 67, 67, 69, 69, 67],
  [65, 65, 64, 64, 62, 62, 60],
];

// Position of the note where each chord of the line starts.
const LINE_CHORD_NOTES = [
  [0, 4, 6],
  [0, 2, 4, 6],
  [0, 2, 4, 6],
  [0, 2, 4, 6],
  [0, 4, 6],
  [0, 2, 4, 6],
];

export const DEMO_CHORD_SHEET = `{comment: Melodia tradicional (domínio público). A letra são os nomes das notas.}
{start_of_verse: Intro}
[C]  [G]  [C]
{end_of_verse}

{start_of_verse: Parte 1}
[C]Dó dó sol sol [F]lá lá [C]sol
[F]Fá fá [C]mi mi [G]ré ré [C]dó
{end_of_verse}

{start_of_chorus: Parte 2}
[C]Sol sol [F]fá fá [C]mi mi [G]ré
[C]Sol sol [F]fá fá [C]mi mi [G]ré
{end_of_chorus}

{start_of_verse: Parte 3}
[C]Dó dó sol sol [F]lá lá [C]sol
[F]Fá fá [C]mi mi [G]ré ré [C]dó
{end_of_verse}
`;

export const DEMO_MELODY: MelodyNote[] = LINE_MELODIES.flatMap((line, lineNumber) =>
  line.map((midi, position) => ({
    startMs: FIRST_LINE_MS + lineNumber * LINE_MS + position * BEAT_MS,
    durationMs: position === line.length - 1 ? 1100 : 550,
    midi,
  })),
);

export const DEMO_TIMINGS: LineTiming[] = [
  { lineIndex: 0, startMs: 0, chordTimes: [0, 1200, 2400] },
  ...LINE_CHORD_NOTES.map((notes, lineNumber) => {
    const startMs = FIRST_LINE_MS + lineNumber * LINE_MS;
    return {
      lineIndex: lineNumber + 1,
      startMs,
      chordTimes: notes.map((position) => startMs + position * BEAT_MS),
    };
  }),
];

export const DEMO_ARTIST: Artist = { id: 1, name: 'VoiceTabs Demo', slug: 'voicetabs-demo' };

export const DEMO_SONG_DETAILS: SongDetails = {
  song: {
    id: 1,
    artistId: DEMO_ARTIST.id,
    title: 'Escala das Estrelas (demonstração)',
    slug: 'escala-das-estrelas',
    originalKey: 'C',
    youtubeVideoId: null,
    youtubeOffsetMs: 0,
    status: 'published',
    artist: DEMO_ARTIST,
  },
  chordSheet: DEMO_CHORD_SHEET,
  melody: DEMO_MELODY,
  melodyRange: { low: 60, high: 69 },
  timings: DEMO_TIMINGS,
};
