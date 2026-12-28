import type { Artist, SongDetails } from '../api/types';
import { parseChordPro } from '../domain/chordpro';
import { chordsOverLyricsToChordPro } from '../domain/chordsOverLyrics';
import { keyName, parseKey } from '../domain/keys';
import { melodyRange, parseMelodyNotes, type MelodyNote } from '../domain/melody';
import { slugify, validateSlug } from '../domain/slug';
import { sortTimings, type LineTiming } from '../domain/sync';
import { parseYouTubeVideoId } from '../domain/youtube';

/**
 * Songs kept only on the developer machine (web/src/demo/local, ignored by git) and shown in demo mode.
 * The song data lives in ChordPro directives at the top of the file; see web/src/demo/local/README.md.
 */
export interface LocalSong {
  title: string;
  artistName: string;
  originalKey: string;
  youtubeVideoId: string | null;
  youtubeOffsetMs: number;
  chordSheet: string;
  melody: MelodyNote[] | null;
  timings: LineTiming[];
}

export interface ParsedLocalSong {
  song: LocalSong;
  warnings: string[];
}

const METADATA_PATTERN = /^\s*\{\s*([A-Za-z_]+)\s*:\s*(.*?)\s*\}\s*$/;
const FIRST_LOCAL_ID = 1001;

function readMetadata(source: string): Map<string, string> {
  const metadata = new Map<string, string>();
  for (const line of source.split(/\r\n?|\n/)) {
	const match = METADATA_PATTERN.exec(line);
	const name = match?.[1].toLowerCase();
	if (match && name && match[2] && !metadata.has(name)) {
	  metadata.set(name, match[2]);
	}
  }
  return metadata;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseTimings(value: unknown, lineCount: number): LineTiming[] {
  if (!Array.isArray(value)) {
	throw new Error('"timings" deve ser uma lista.');
  }
  return sortTimings(
	value.map((item: unknown, position) => {
	  const timing = item as Partial<Record<'lineIndex' | 'startMs' | 'chordTimes', unknown>> | null;
	  if (
		!timing ||
		!Number.isInteger(timing.lineIndex) ||
		!isFiniteNumber(timing.startMs) ||
		!Array.isArray(timing.chordTimes)
	  ) {
		throw new Error(`Tempo ${position + 1} inválido: use { lineIndex, startMs, chordTimes }.`);
	  }
	  const lineIndex = timing.lineIndex as number;
	  if (lineIndex < 0 || lineIndex >= lineCount) {
		throw new Error(`A linha ${lineIndex} não existe na cifra; a cifra mudou, rode o pipeline de novo.`);
	  }
	  return {
		lineIndex,
		startMs: timing.startMs,
		chordTimes: timing.chordTimes.map((time: unknown) => (isFiniteNumber(time) ? time : null)),
	  };
	}),
  );
}

/**
 * Reads a local song file. Throws when required data is missing or invalid (title, artist, key).
 * The sheet may use ChordPro or chords above the lyrics (converted here); a "Tom: G" line fills a missing {key}.
 * Problems in the optional melody file (pipeline output) only produce warnings.
 */
export function parseLocalSong(fileSource: string, melodyData?: unknown): ParsedLocalSong {
  const { source, detectedKey } = chordsOverLyricsToChordPro(fileSource);
  const metadata = readMetadata(source);
  const title = metadata.get('title') ?? metadata.get('t');
  const artistName = metadata.get('artist');
  if (!title || !artistName) {
	throw new Error('Preencha {title: ...} e {artist: ...}.');
  }
  const artistSlugError = validateSlug(slugify(artistName), 'artist');
  if (artistSlugError) {
	throw new Error(`Nome do artista inválido: ${artistSlugError}`);
  }
  const keyText = metadata.get('key');
  const key = (keyText ? parseKey(keyText) : null) ?? (detectedKey ? parseKey(detectedKey) : null);
  if (!key) {
	throw new Error(`Preencha {key: ...} com o tom original (ex.: G, Bb, F#m); valor atual: "${keyText ?? ''}".`);
  }
  const offsetText = metadata.get('youtube_offset');
  const youtubeOffsetMs = offsetText ? Number(offsetText) : 0;
  if (!Number.isInteger(youtubeOffsetMs)) {
	throw new Error(`{youtube_offset: ...} deve ser um número inteiro de milissegundos; valor atual: "${offsetText}".`);
  }

  const warnings: string[] = [];
  let youtubeVideoId: string | null = null;
  const youtubeText = metadata.get('youtube');
  if (youtubeText) {
	youtubeVideoId = parseYouTubeVideoId(youtubeText);
	if (!youtubeVideoId) {
	  warnings.push(`Link do YouTube inválido: "${youtubeText}".`);
	}
  }

  let melody: MelodyNote[] | null = null;
  let timings: LineTiming[] = [];
  if (melodyData !== undefined) {
	try {
	  const data = melodyData as { notes?: unknown; timings?: unknown } | null;
	  melody = parseMelodyNotes(data?.notes);
	  timings = parseTimings(data?.timings ?? [], parseChordPro(source).lineCount);
	} catch (error) {
	  melody = null;
	  timings = [];
	  warnings.push(`Melodia ignorada: ${error instanceof Error ? error.message : String(error)}`);
	}
  }

  return {
	song: {
	  title,
	  artistName,
	  originalKey: keyName(key),
	  youtubeVideoId,
	  youtubeOffsetMs,
	  chordSheet: source,
	  melody,
	  timings,
	},
	warnings,
  };
}

/** Adds the local songs to the demo catalog, with ids that do not collide with the demo song. */
export function buildDemoCatalog(base: readonly SongDetails[], localSongs: readonly LocalSong[]): SongDetails[] {
  const catalog = [...base];
  const artists = new Map<string, Artist>(base.map((details) => [details.song.artist.slug, details.song.artist]));
  let nextId = FIRST_LOCAL_ID;
  for (const local of localSongs) {
	const artistSlug = slugify(local.artistName);
	const slug = slugify(local.title);
	if (!slug || catalog.some((details) => details.song.artist.slug === artistSlug && details.song.slug === slug)) {
	  continue;
	}
	let artist = artists.get(artistSlug);
	if (!artist) {
	  artist = { id: nextId, name: local.artistName, slug: artistSlug };
	  artists.set(artistSlug, artist);
	  nextId += 1;
	}
	catalog.push({
	  song: {
		id: nextId,
		artistId: artist.id,
		title: local.title,
		slug,
		originalKey: local.originalKey,
		youtubeVideoId: local.youtubeVideoId,
		youtubeOffsetMs: local.youtubeOffsetMs,
		status: 'published',
		artist,
	  },
	  chordSheet: local.chordSheet,
	  melody: local.melody,
	  melodyRange: local.melody ? melodyRange(local.melody) : null,
	  timings: local.timings,
	});
	nextId += 1;
  }
  return catalog;
}
