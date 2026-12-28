import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteSong, getAdminSong, listArtists, saveChordSheet, saveSong, updateSongOffset } from '../../api/admin';
import type { Artist, SongDetails, SongStatus } from '../../api/types';
import { ErrorAlert, LoadingState, SuccessAlert } from '../../components/common/Feedback';
import { ChordSheetView } from '../../components/song/ChordSheetView';
import { PlaybackControls } from '../../components/song/PlaybackControls';
import { parseChordPro, sheetChords } from '../../domain/chordpro';
import { parseChord } from '../../domain/chords';
import { keyName, keysWithSameMode, parseKey } from '../../domain/keys';
import { midiToNoteName } from '../../domain/notes';
import { slugify, validateSlug } from '../../domain/slug';
import { activeChordAt, activeTimingAt, melodyTimeFromVideo } from '../../domain/sync';
import { parseYouTubeVideoId } from '../../domain/youtube';
import { errorMessage, useAsync } from '../../hooks/useAsync';
import { formatTime, usePlaybackTime } from '../../hooks/usePlaybackTime';
import type { PlaybackController } from '../../player/clock';
import { YouTubePlayer } from '../../player/YouTubePlayer';

const KEY_OPTIONS = [
  ...keysWithSameMode({ tonic: 0, minor: false }),
  ...keysWithSameMode({ tonic: 0, minor: true }),
].map(keyName);

const SHEET_PLACEHOLDER = `{start_of_verse: Parte 1}
[G]Primeira linha da [D]letra
[Em]Segunda [C]linha
{end_of_verse}

{start_of_chorus}
[C]Refrão [G]aqui
{end_of_chorus}`;

interface SongFormValues {
  artistId: number | '';
  title: string;
  slug: string;
  originalKey: string;
  youtubeLink: string;
  status: SongStatus;
  chordSheet: string;
}

function initialValues(details: SongDetails | null): SongFormValues {
  if (!details) {
    return { artistId: '', title: '', slug: '', originalKey: 'C', youtubeLink: '', status: 'draft', chordSheet: '' };
  }
  const { song } = details;
  return {
    artistId: song.artistId,
    title: song.title,
    slug: song.slug,
    originalKey: song.originalKey,
    youtubeLink: song.youtubeVideoId ? `https://www.youtube.com/watch?v=${song.youtubeVideoId}` : '',
    status: song.status,
    chordSheet: details.chordSheet,
  };
}

function SongForm({ details, artists, onSaved }: { details: SongDetails | null; artists: Artist[]; onSaved: (id: number) => void }) {
  const [values, setValues] = useState<SongFormValues>(() => initialValues(details));
  const [slugEdited, setSlugEdited] = useState(Boolean(details));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const sheet = useMemo(() => parseChordPro(values.chordSheet), [values.chordSheet]);
  const unknownChords = useMemo(() => sheetChords(sheet).filter((chord) => parseChord(chord) === null), [sheet]);
  const timedLineLimit = details ? Math.max(-1, ...details.timings.map((timing) => timing.lineIndex)) + 1 : 0;

  function update<K extends keyof SongFormValues>(field: K, value: SongFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (values.artistId === '') {
      setError('Escolha o artista.');
      return;
    }
    if (!values.title.trim()) {
      setError('Informe o título.');
      return;
    }
    const slugError = validateSlug(values.slug, 'song');
    if (slugError) {
      setError(slugError);
      return;
    }
    const videoId = values.youtubeLink.trim() ? parseYouTubeVideoId(values.youtubeLink) : null;
    if (values.youtubeLink.trim() && !videoId) {
      setError('Link do YouTube inválido.');
      return;
    }
    setSaving(true);
    try {
      const id = await saveSong(
        {
          artistId: values.artistId,
          title: values.title,
          slug: values.slug,
          originalKey: values.originalKey,
          youtubeVideoId: videoId,
          status: values.status,
        },
        details?.song.id,
      );
      await saveChordSheet(id, values.chordSheet);
      onSaved(id);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <ErrorAlert message={error} />
      <div className="row g-3">
        <div className="col-md-6">
          <label htmlFor="song-artist" className="form-label">
            Artista
          </label>
          <select
            id="song-artist"
            className="form-select"
            value={values.artistId}
            onChange={(event) => update('artistId', event.target.value ? Number(event.target.value) : '')}
          >
            <option value="">Escolha...</option>
            {artists.map((artist) => (
              <option key={artist.id} value={artist.id}>
                {artist.name}
              </option>
            ))}
          </select>
          {artists.length === 0 && (
            <div className="form-text">
              Cadastre o artista primeiro em{' '}
              <Link to="/admin/artistas" className="link-brand">
                Artistas
              </Link>
              .
            </div>
          )}
        </div>
        <div className="col-md-6">
          <label htmlFor="song-title" className="form-label">
            Título
          </label>
          <input
            id="song-title"
            className="form-control"
            value={values.title}
            onChange={(event) => {
              update('title', event.target.value);
              if (!slugEdited) {
                update('slug', slugify(event.target.value));
              }
            }}
          />
        </div>
        <div className="col-md-4">
          <label htmlFor="song-slug" className="form-label">
            Endereço (slug)
          </label>
          <input
            id="song-slug"
            className="form-control"
            value={values.slug}
            onChange={(event) => {
              update('slug', event.target.value);
              setSlugEdited(true);
            }}
          />
        </div>
        <div className="col-md-2">
          <label htmlFor="song-key" className="form-label">
            Tom original
          </label>
          <select id="song-key" className="form-select" value={values.originalKey} onChange={(event) => update('originalKey', event.target.value)}>
            {KEY_OPTIONS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label htmlFor="song-youtube" className="form-label">
            Link do YouTube
          </label>
          <input
            id="song-youtube"
            className="form-control"
            placeholder="https://www.youtube.com/watch?v=..."
            value={values.youtubeLink}
            onChange={(event) => update('youtubeLink', event.target.value)}
          />
        </div>
        <div className="col-md-2">
          <label htmlFor="song-status" className="form-label">
            Status
          </label>
          <select id="song-status" className="form-select" value={values.status} onChange={(event) => update('status', event.target.value as SongStatus)}>
            <option value="draft">Rascunho</option>
            <option value="published">Publicada</option>
          </select>
        </div>
        <div className="col-lg-6">
          <label htmlFor="song-sheet" className="form-label">
            Cifra (formato ChordPro)
          </label>
          <textarea
            id="song-sheet"
            className="form-control font-monospace sheet-editor"
            rows={22}
            placeholder={SHEET_PLACEHOLDER}
            value={values.chordSheet}
            onChange={(event) => update('chordSheet', event.target.value)}
            spellCheck={false}
          />
          <div className="form-text">
            Acordes entre colchetes antes da sílaba: <code>[G]Letra [D]aqui</code>. Seções com{' '}
            <code>{'{start_of_verse: Nome}'}</code> / <code>{'{end_of_verse}'}</code> (também chorus e bridge). Comentários com{' '}
            <code>{'{c: texto}'}</code>. Veja docs/chord-format.md.
          </div>
          {unknownChords.length > 0 && (
            <div className="alert alert-warning small mt-2 mb-0">
              Acordes não reconhecidos (não serão transpostos): {unknownChords.join(', ')}
            </div>
          )}
          {details && details.timings.length > 0 && sheet.lineCount !== timedLineLimit && (
            <div className="alert alert-warning small mt-2 mb-0">
              A cifra tem {sheet.lineCount} linha(s) de conteúdo, mas a sincronização foi feita com {timedLineLimit}. Se você mudou
              as linhas, rode o pipeline de melodia de novo para refazer a sincronização.
            </div>
          )}
        </div>
        <div className="col-lg-6">
          <div className="form-label">Prévia ({sheet.lineCount} linhas)</div>
          <div className="sheet-preview border rounded p-3">
            <ChordSheetView sheet={sheet} />
          </div>
        </div>
      </div>
      <div className="mt-4">
        <button type="submit" className="btn btn-brand" disabled={saving}>
          {saving ? 'Salvando...' : 'Salvar música'}
        </button>
      </div>
    </form>
  );
}

function MelodyStatus({ details }: { details: SongDetails }) {
  const { song, melody, melodyRange, timings } = details;
  return (
    <div className="panel h-100">
      <h2 className="h5">Melodia e sincronização</h2>
      {melody && melodyRange ? (
        <ul className="small mb-3">
          <li>{melody.length} notas extraídas</li>
          <li>
            Extensão: {midiToNoteName(melodyRange.low)} a {midiToNoteName(melodyRange.high)}
          </li>
          <li>{timings.length} linha(s) sincronizada(s)</li>
        </ul>
      ) : (
        <p className="small text-secondary">
          Ainda sem melodia. Sem ela, "Descobrir meu tom" fica menos preciso e o treino de afinação fica indisponível.
        </p>
      )}
      <p className="small mb-1">Para extrair ou atualizar (no seu computador, com o áudio da música):</p>
      <pre className="small bg-light border rounded p-2 mb-1">
        <code>{`cd tools/melody-pipeline\npython -m melody_pipeline --song-id ${song.id} --audio caminho/da/musica.mp3`}</code>
      </pre>
      <p className="small text-secondary mb-0">Veja tools/melody-pipeline/README.md. Depois recarregue esta página.</p>
    </div>
  );
}

const NUDGE_MS = 100;

function OffsetCalibration({ details }: { details: SongDetails }) {
  const { song, timings } = details;
  const [controller, setController] = useState<PlaybackController | null>(null);
  const [offsetMs, setOffsetMs] = useState(song.youtubeOffsetMs);
  const [savedOffsetMs, setSavedOffsetMs] = useState(song.youtubeOffsetMs);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const playback = usePlaybackTime(controller);
  const sheet = useMemo(() => parseChordPro(details.chordSheet), [details.chordSheet]);
  const melodyTime = melodyTimeFromVideo(playback.timeMs, offsetMs);
  const activeTiming = activeTimingAt(timings, melodyTime);
  const activeChord = activeTiming ? activeChordAt(activeTiming, melodyTime) : null;
  const firstLine = timings[0];

  async function handleSave() {
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      await updateSongOffset(song.id, offsetMs);
      setSavedOffsetMs(offsetMs);
      setSuccess('Ajuste salvo.');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel">
      <h2 className="h5">Ajuste do vídeo</h2>
      <p className="small text-secondary">
        O vídeo pode ter uma introdução que o áudio usado na extração não tem. Toque o vídeo e ajuste o atraso até a linha
        destacada acompanhar o canto. Dica: pause no exato início do áudio usado e clique em "usar o tempo atual".
      </p>
      <ErrorAlert message={error} />
      <SuccessAlert message={success} />
      <div className="row g-3">
        <div className="col-lg-5">
          <YouTubePlayer videoId={song.youtubeVideoId!} onReady={setController} />
          <div className="mt-2">
            <PlaybackControls controller={controller} playback={playback} />
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
            <label htmlFor="offset-input" className="small">
              Atraso (ms)
            </label>
            <div className="input-group input-group-sm" style={{ maxWidth: 220 }}>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setOffsetMs((value) => value - NUDGE_MS)}>
                −{NUDGE_MS}
              </button>
              <input
                id="offset-input"
                type="number"
                className="form-control"
                value={offsetMs}
                onChange={(event) => setOffsetMs(Math.round(Number(event.target.value) || 0))}
              />
              <button type="button" className="btn btn-outline-secondary" onClick={() => setOffsetMs((value) => value + NUDGE_MS)}>
                +{NUDGE_MS}
              </button>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-link link-brand"
              disabled={!controller}
              onClick={() => setOffsetMs(Math.round(playback.timeMs))}
            >
              Usar o tempo atual ({formatTime(playback.timeMs)})
            </button>
          </div>
          <div className="d-flex gap-2 mt-3">
            {firstLine && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={!controller}
                onClick={() => {
                  controller?.seekTo(Math.max(0, firstLine.startMs + offsetMs - 2000));
                  controller?.play();
                }}
              >
                Testar a partir da primeira linha
              </button>
            )}
            <button type="button" className="btn btn-sm btn-brand" disabled={saving || offsetMs === savedOffsetMs} onClick={handleSave}>
              {saving ? 'Salvando...' : 'Salvar ajuste'}
            </button>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="sheet-preview border rounded p-3">
            <ChordSheetView
              sheet={sheet}
              activeLineIndex={activeTiming?.lineIndex ?? null}
              activeChordPosition={activeChord}
              autoScroll={playback.playing}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSongEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const songId = id ? Number(id) : null;
  const isNew = songId === null;
  const artists = useAsync(() => listArtists(), []);
  const song = useAsync(() => (songId ? getAdminSong(songId) : Promise.resolve(null)), [songId]);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setDeleteError(null);
  }, [songId]);

  if (id !== undefined && (!Number.isInteger(songId) || (songId ?? 0) <= 0)) {
    return <ErrorAlert message="Identificador de música inválido." />;
  }
  if (artists.loading || song.loading) {
    return <LoadingState />;
  }
  if (artists.error || song.error) {
    return <ErrorAlert message={artists.error ?? song.error} />;
  }
  if (!isNew && !song.data) {
    return <ErrorAlert message="Música não encontrada." />;
  }

  const details = song.data;

  async function handleDelete() {
    if (!details || !window.confirm(`Excluir "${details.song.title}" com cifra, melodia e tons salvos pelos usuários?`)) {
      return;
    }
    try {
      await deleteSong(details.song.id);
      navigate('/admin', { replace: true });
    } catch (reason) {
      setDeleteError(errorMessage(reason));
    }
  }

  const originalKey = details ? parseKey(details.song.originalKey) : null;

  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
        <h2 className="h5 mb-0">{details ? details.song.title : 'Nova música'}</h2>
        {details && (
          <>
            <span className="text-secondary small">
              {details.song.artist.name} · tom {originalKey ? keyName(originalKey) : details.song.originalKey}
            </span>
            <Link to={`/${details.song.artist.slug}/${details.song.slug}`} className="btn btn-sm btn-outline-secondary ms-auto">
              Ver no site
            </Link>
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={handleDelete}>
              Excluir
            </button>
          </>
        )}
      </div>
      <ErrorAlert message={deleteError} />
      <SuccessAlert message={notice} />
      <SongForm
        key={details?.song.id ?? 'new'}
        details={details}
        artists={artists.data ?? []}
        onSaved={(savedId) => {
          setNotice('Música salva.');
          if (isNew) {
            navigate(`/admin/musicas/${savedId}`, { replace: true });
          } else {
            song.reload();
          }
        }}
      />
      {details && (
        <div className="row g-4 mt-1">
          <div className="col-lg-4">
            <MelodyStatus details={details} />
          </div>
          <div className="col-lg-8">
            {details.song.youtubeVideoId && details.timings.length > 0 ? (
              <OffsetCalibration details={details} />
            ) : (
              <div className="panel h-100 small text-secondary">
                O ajuste do vídeo aparece quando a música tiver link do YouTube e sincronização (gerada pelo pipeline).
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
