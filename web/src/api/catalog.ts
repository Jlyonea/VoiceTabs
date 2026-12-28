import { DEMO_SONGS } from '../demo/demoSongs';
import { parseMelodyNotes } from '../domain/melody';
import { sortTimings, type LineTiming } from '../domain/sync';
import { isDemoMode } from '../lib/supabase';
import { db, single, unwrap } from './client';
import {
  mapArtist,
  mapSong,
  type Artist,
  type ArtistRow,
  type ArtistWithSongs,
  type SongDetails,
  type SongRow,
  type SongSummary,
  songSummary,
} from './types';

export const SONG_DETAILS_SELECT =
  'id, artist_id, title, slug, original_key, youtube_video_id, youtube_offset_ms, status, ' +
  'chord_sheets(content), song_melodies(notes, range_low, range_high), ' +
  'song_line_timings(line_index, start_ms, chord_times)';

interface SongDetailsRow extends SongRow {
  chord_sheets: { content: string } | { content: string }[] | null;
  song_melodies:
    | { notes: unknown; range_low: number; range_high: number }
    | { notes: unknown; range_low: number; range_high: number }[]
    | null;
  song_line_timings: { line_index: number; start_ms: number; chord_times: unknown }[] | null;
}

interface SearchRow {
  song_id: number;
  song_slug: string;
  title: string;
  original_key: string;
  artist_name: string;
  artist_slug: string;
}

function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function mapTimings(rows: SongDetailsRow['song_line_timings']): LineTiming[] {
  return sortTimings(
    (rows ?? []).map((row) => ({
      lineIndex: row.line_index,
      startMs: row.start_ms,
      chordTimes: Array.isArray(row.chord_times)
        ? row.chord_times.map((value) => (typeof value === 'number' ? value : null))
        : [],
    })),
  );
}

export function mapSongDetails(row: SongDetailsRow, artist: Artist): SongDetails {
  const sheet = single(row.chord_sheets);
  const melodyRow = single(row.song_melodies);
  let melody = null;
  if (melodyRow) {
    try {
      melody = parseMelodyNotes(melodyRow.notes);
    } catch {
      melody = null;
    }
  }
  return {
    song: mapSong(row, artist),
    chordSheet: sheet?.content ?? '',
    melody,
    melodyRange: melody && melodyRow ? { low: melodyRow.range_low, high: melodyRow.range_high } : null,
    timings: mapTimings(row.song_line_timings),
  };
}

export async function searchSongs(query: string): Promise<SongSummary[]> {
  if (isDemoMode) {
    const text = normalizeText(query);
    return DEMO_SONGS.map((details) => songSummary(details.song))
      .filter(
        (song) => !text || normalizeText(song.title).includes(text) || normalizeText(song.artistName).includes(text),
      )
      .sort((a, b) => a.title.localeCompare(b.title));
  }
  const rows = await unwrap<SearchRow[]>(db().rpc('search_songs', { search_text: query.trim() }));
  return rows.map((row) => ({
    id: row.song_id,
    slug: row.song_slug,
    title: row.title,
    originalKey: row.original_key,
    artistName: row.artist_name,
    artistSlug: row.artist_slug,
  }));
}

async function getArtistBySlug(slug: string): Promise<Artist | null> {
  const row = await unwrap<ArtistRow | null>(
    db().from('artists').select('id, name, slug').eq('slug', slug).maybeSingle(),
  );
  return row ? mapArtist(row) : null;
}

export async function getArtistWithSongs(artistSlug: string): Promise<ArtistWithSongs | null> {
  if (isDemoMode) {
    const songs = DEMO_SONGS.filter((details) => details.song.artist.slug === artistSlug);
    return songs.length > 0
      ? {
          artist: songs[0].song.artist,
          songs: songs.map((details) => songSummary(details.song)).sort((a, b) => a.title.localeCompare(b.title)),
        }
      : null;
  }
  const artist = await getArtistBySlug(artistSlug);
  if (!artist) {
    return null;
  }
  const rows = await unwrap<Pick<SongRow, 'id' | 'slug' | 'title' | 'original_key'>[]>(
    db().from('songs').select('id, slug, title, original_key').eq('artist_id', artist.id).order('title'),
  );
  return {
    artist,
    songs: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      originalKey: row.original_key,
      artistName: artist.name,
      artistSlug: artist.slug,
    })),
  };
}

export async function getSongDetails(artistSlug: string, songSlug: string): Promise<SongDetails | null> {
  if (isDemoMode) {
    return (
      DEMO_SONGS.find((details) => details.song.artist.slug === artistSlug && details.song.slug === songSlug) ?? null
    );
  }
  const artist = await getArtistBySlug(artistSlug);
  if (!artist) {
    return null;
  }
  const row = await unwrap<SongDetailsRow | null>(
    db().from('songs').select(SONG_DETAILS_SELECT).eq('artist_id', artist.id).eq('slug', songSlug).maybeSingle(),
  );
  return row ? mapSongDetails(row, artist) : null;
}

export type { SongDetailsRow };
