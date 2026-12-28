import { useParams } from 'react-router-dom';
import { getArtistWithSongs } from '../api/catalog';
import { ErrorAlert, LoadingState } from '../components/common/Feedback';
import { PageHeader } from '../components/common/PageHeader';
import { SongList } from '../components/song/SongList';
import { useAsync } from '../hooks/useAsync';
import { NotFoundContent } from './NotFoundPage';

export function ArtistPage() {
  const { artistSlug = '' } = useParams();
  const { data, error, loading } = useAsync(() => getArtistWithSongs(artistSlug), [artistSlug]);

  if (loading) {
    return <LoadingState />;
  }
  if (error) {
    return <ErrorAlert message={error} />;
  }
  if (!data) {
    return <NotFoundContent message="Artista não encontrado." />;
  }
  return (
    <>
      <PageHeader title={data.artist.name} subtitle={`${data.songs.length} música(s)`} />
      <SongList songs={data.songs} showArtist={false} />
    </>
  );
}
