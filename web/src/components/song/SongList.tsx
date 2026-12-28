import { Link } from 'react-router-dom';
import type { SongSummary } from '../../api/types';
import { EmptyState } from '../common/Feedback';

export function SongList({ songs, showArtist = true }: { songs: SongSummary[]; showArtist?: boolean }) {
  if (songs.length === 0) {
    return <EmptyState>Nenhuma música encontrada.</EmptyState>;
  }
  return (
    <div className="list-group song-list">
      {songs.map((song) => (
        <Link
          key={song.id}
          to={`/${song.artistSlug}/${song.slug}`}
          className="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
        >
          <span>
            <span className="fw-semibold">{song.title}</span>
            {showArtist && <span className="text-secondary"> · {song.artistName}</span>}
          </span>
          <span className="badge rounded-pill text-bg-light" title="Tom original">
            {song.originalKey}
          </span>
        </Link>
      ))}
    </div>
  );
}
