import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { searchSongs } from '../api/catalog';
import { ErrorAlert, LoadingState } from '../components/common/Feedback';
import { SongList } from '../components/song/SongList';
import { useAsync } from '../hooks/useAsync';

const SEARCH_DELAY_MS = 300;

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const [text, setText] = useState(query);
  const { data, error, loading } = useAsync(() => searchSongs(query), [query]);
  const lastQueryRef = useRef(query);

  // Navigation (e.g. the "Músicas" link) changes the query without typing.
  useEffect(() => {
    if (query !== lastQueryRef.current) {
      lastQueryRef.current = query;
      setText(query);
    }
  }, [query]);

  useEffect(() => {
    const value = text.trim();
    if (value === lastQueryRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      lastQueryRef.current = value;
      setSearchParams(value ? { q: value } : {}, { replace: true });
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text, setSearchParams]);

  return (
    <>
      <section className="hero text-center py-4 mb-4">
        <h1 className="display-6 fw-semibold">
          Cifras no <span className="text-brand">tom da sua voz</span>
        </h1>
        <p className="lead text-secondary mb-0">
          Cante a música, descubra o seu tom e toque com a cifra já transposta. Depois treine a afinação com o vídeo.
        </p>
      </section>

      <form className="search-form mb-4" role="search" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="song-search" className="visually-hidden">
          Buscar música ou artista
        </label>
        <input
          id="song-search"
          type="search"
          className="form-control form-control-lg"
          placeholder="Buscar música ou artista"
          value={text}
          onChange={(event) => setText(event.target.value)}
          autoComplete="off"
        />
      </form>

      <h2 className="h5 mb-3">{query ? `Resultados para “${query}”` : 'Músicas'}</h2>
      <ErrorAlert message={error} />
      {loading ? <LoadingState /> : data && <SongList songs={data} />}
    </>
  );
}
