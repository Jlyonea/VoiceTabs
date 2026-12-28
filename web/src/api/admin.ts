import { db, execute, single, unwrap } from './client';
import { mapSongDetails, SONG_DETAILS_SELECT, type SongDetailsRow } from './catalog';
import { mapArtist, mapSong, type Artist, type ArtistRow, type Song, type SongDetails, type SongRow, type SongStatus } from './types';

export interface ArtistInput {
  name: string;
  slug: string;
}

export interface SongInput {
  artistId: number;
  title: string;
  slug: string;
  originalKey: string;
  youtubeVideoId: string | null;
  status: SongStatus;
}

export interface AdminSongListItem {
  song: Song;
  hasMelody: boolean;
}

export async function listArtists(): Promise<Artist[]> {
  const rows = await unwrap<ArtistRow[]>(db().from('artists').select('id, name, slug').order('name'));
  return rows.map(mapArtist);
}

export async function createArtist(input: ArtistInput): Promise<void> {
  await execute(db().from('artists').insert({ name: input.name.trim(), slug: input.slug }));
}

export async function updateArtist(id: number, input: ArtistInput): Promise<void> {
  await execute(db().from('artists').update({ name: input.name.trim(), slug: input.slug }).eq('id', id));
}

export async function deleteArtist(id: number): Promise<void> {
  await execute(db().from('artists').delete().eq('id', id));
}

interface AdminSongRow extends SongRow {
  artists: ArtistRow | ArtistRow[] | null;
  song_melodies: { song_id: number } | { song_id: number }[] | null;
}

export async function listAdminSongs(): Promise<AdminSongListItem[]> {
  const rows = await unwrap<AdminSongRow[]>(
    db()
      .from('songs')
      .select(
        'id, artist_id, title, slug, original_key, youtube_video_id, youtube_offset_ms, status, ' +
          'artists(id, name, slug), song_melodies(song_id)',
      )
      .order('title')
      .overrideTypes<AdminSongRow[], { merge: false }>(),
  );
  return rows
    .flatMap((row) => {
      const artist = single(row.artists);
      return artist ? [{ song: mapSong(row, mapArtist(artist)), hasMelody: single(row.song_melodies) !== null }] : [];
    })
    .sort((a, b) => a.song.artist.name.localeCompare(b.song.artist.name) || a.song.title.localeCompare(b.song.title));
}

export async function getAdminSong(id: number): Promise<SongDetails | null> {
  const row = await unwrap<(SongDetailsRow & { artists: ArtistRow | ArtistRow[] | null }) | null>(
    db()
      .from('songs')
      .select(`${SONG_DETAILS_SELECT}, artists(id, name, slug)`)
      .eq('id', id)
      .maybeSingle(),
  );
  const artist = single(row?.artists);
  return row && artist ? mapSongDetails(row, mapArtist(artist)) : null;
}

/** Creates or updates a song and returns its id. */
export async function saveSong(input: SongInput, id?: number): Promise<number> {
  const values = {
    artist_id: input.artistId,
    title: input.title.trim(),
    slug: input.slug,
    original_key: input.originalKey,
    youtube_video_id: input.youtubeVideoId,
    status: input.status,
    updated_at: new Date().toISOString(),
  };
  if (id) {
    await execute(db().from('songs').update(values).eq('id', id));
    return id;
  }
  const row = await unwrap<{ id: number }>(db().from('songs').insert(values).select('id').single());
  return row.id;
}

export async function saveChordSheet(songId: number, content: string): Promise<void> {
  await execute(
    db()
      .from('chord_sheets')
      .upsert({ song_id: songId, content, updated_at: new Date().toISOString() }, { onConflict: 'song_id' }),
  );
}

export async function updateSongOffset(songId: number, offsetMs: number): Promise<void> {
  await execute(
    db()
      .from('songs')
      .update({ youtube_offset_ms: Math.round(offsetMs), updated_at: new Date().toISOString() })
      .eq('id', songId),
  );
}

export async function deleteSong(id: number): Promise<void> {
  await execute(db().from('songs').delete().eq('id', id));
}
