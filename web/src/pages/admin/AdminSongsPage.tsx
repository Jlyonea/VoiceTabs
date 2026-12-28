import { Link } from 'react-router-dom';
import { listAdminSongs } from '../../api/admin';
import { EmptyState, ErrorAlert, LoadingState } from '../../components/common/Feedback';
import { useAsync } from '../../hooks/useAsync';

export function AdminSongsPage() {
  const { data, error, loading } = useAsync(() => listAdminSongs(), []);

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h5 mb-0">Músicas</h2>
        <Link to="/admin/musicas/nova" className="btn btn-brand btn-sm">
          Nova música
        </Link>
      </div>
      <ErrorAlert message={error} />
      {loading ? (
        <LoadingState />
      ) : !data || data.length === 0 ? (
        <EmptyState>Nenhuma música cadastrada. Comece cadastrando um artista e depois a música.</EmptyState>
      ) : (
        <div className="table-responsive panel p-0">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th>Música</th>
                <th>Artista</th>
                <th>Tom</th>
                <th>Vídeo</th>
                <th>Melodia</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map(({ song, hasMelody }) => (
                <tr key={song.id}>
                  <td>
                    <Link to={`/admin/musicas/${song.id}`} className="link-brand fw-semibold">
                      {song.title}
                    </Link>
                  </td>
                  <td>{song.artist.name}</td>
                  <td>{song.originalKey}</td>
                  <td>{song.youtubeVideoId ? 'sim' : <span className="text-secondary">não</span>}</td>
                  <td>{hasMelody ? 'extraída' : <span className="text-secondary">pendente</span>}</td>
                  <td>
                    <span className={`badge ${song.status === 'published' ? 'text-bg-success' : 'text-bg-warning'}`}>
                      {song.status === 'published' ? 'publicada' : 'rascunho'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
