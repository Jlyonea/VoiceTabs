import { db, execute, single, unwrap } from './client';
import type { SavedSongKey, UserSongKey } from './types';

interface UserSongKeyRow {
  song_id: number;
  semitone_offset: number;
  capo: number;
}

interface SavedSongRow {
  id: number;
  slug: string;
  title: string;
  original_key: string;
  artists: { name: string; slug: string } | { name: string; slug: string }[] | null;
}

interface SavedSongKeyRow extends UserSongKeyRow {
  updated_at: string;
  songs: SavedSongRow | SavedSongRow[] | null;
}

function mapKey(row: UserSongKeyRow): UserSongKey {
  return { songId: row.song_id, semitoneOffset: row.semitone_offset, capo: row.capo };
}

/** Key saved by the signed-in user for the song (RLS returns only their own rows). */
export async function getUserSongKey(songId: number): Promise<UserSongKey | null> {
  const row = await unwrap<UserSongKeyRow | null>(
    db().from('user_song_keys').select('song_id, semitone_offset, capo').eq('song_id', songId).maybeSingle(),
  );
  return row ? mapKey(row) : null;
}

export async function saveUserSongKey(userId: string, key: UserSongKey): Promise<void> {
  await execute(
    db()
      .from('user_song_keys')
      .upsert(
        {
          user_id: userId,
          song_id: key.songId,
          semitone_offset: key.semitoneOffset,
          capo: key.capo,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,song_id' },
      ),
  );
}

export async function deleteUserSongKey(songId: number): Promise<void> {
  await execute(db().from('user_song_keys').delete().eq('song_id', songId));
}

export async function listUserSongKeys(): Promise<SavedSongKey[]> {
  const rows = await unwrap<SavedSongKeyRow[]>(
    db()
      .from('user_song_keys')
      .select('song_id, semitone_offset, capo, updated_at, songs(id, slug, title, original_key, artists(name, slug))')
      .order('updated_at', { ascending: false })
      .overrideTypes<SavedSongKeyRow[], { merge: false }>(),
  );
  return rows.flatMap((row) => {
    const song = single(row.songs);
    const artist = single(song?.artists);
    if (!song || !artist) {
      return [];
    }
    return [
      {
        ...mapKey(row),
        updatedAt: row.updated_at,
        song: {
          id: song.id,
          slug: song.slug,
          title: song.title,
          originalKey: song.original_key,
          artistName: artist.name,
          artistSlug: artist.slug,
        },
      },
    ];
  });
}
