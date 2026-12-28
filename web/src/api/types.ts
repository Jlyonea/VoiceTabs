import type { MelodyNote, NoteRange } from '../domain/melody';
import type { LineTiming } from '../domain/sync';

export type Role = 'user' | 'admin';

export interface Profile {
  id: string;
  displayName: string;
  role: Role;
}

export interface Artist {
  id: number;
  name: string;
  slug: string;
}

export type SongStatus = 'draft' | 'published';

export interface Song {
  id: number;
  artistId: number;
  title: string;
  slug: string;
  originalKey: string;
  youtubeVideoId: string | null;
  youtubeOffsetMs: number;
  status: SongStatus;
  artist: Artist;
}

export interface SongSummary {
  id: number;
  slug: string;
  title: string;
  originalKey: string;
  artistName: string;
  artistSlug: string;
}

export interface SongDetails {
  song: Song;
  chordSheet: string;
  melody: MelodyNote[] | null;
  melodyRange: NoteRange | null;
  timings: LineTiming[];
}

export interface ArtistWithSongs {
  artist: Artist;
  songs: SongSummary[];
}

export interface UserSongKey {
  songId: number;
  semitoneOffset: number;
  capo: number;
}

export interface SavedSongKey extends UserSongKey {
  song: SongSummary;
  updatedAt: string;
}

/** Row shapes returned by PostgREST. */
export interface ArtistRow {
  id: number;
  name: string;
  slug: string;
}

export interface SongRow {
  id: number;
  artist_id: number;
  title: string;
  slug: string;
  original_key: string;
  youtube_video_id: string | null;
  youtube_offset_ms: number;
  status: SongStatus;
}

export function mapArtist(row: ArtistRow): Artist {
  return { id: row.id, name: row.name, slug: row.slug };
}

export function mapSong(row: SongRow, artist: Artist): Song {
  return {
    id: row.id,
    artistId: row.artist_id,
    title: row.title,
    slug: row.slug,
    originalKey: row.original_key,
    youtubeVideoId: row.youtube_video_id,
    youtubeOffsetMs: row.youtube_offset_ms,
    status: row.status,
    artist,
  };
}

export function songSummary(song: Song): SongSummary {
  return {
    id: song.id,
    slug: song.slug,
    title: song.title,
    originalKey: song.originalKey,
    artistName: song.artist.name,
    artistSlug: song.artist.slug,
  };
}
