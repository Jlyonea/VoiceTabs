import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getSongDetails } from '../api/catalog';
import type { SongDetails, UserSongKey } from '../api/types';
import { getUserSongKey, saveUserSongKey } from '../api/userKeys';
import { useAuth } from '../auth/AuthProvider';
import { ErrorAlert, LoadingState } from '../components/common/Feedback';
import { ChordSheetView } from '../components/song/ChordSheetView';
import { KeyFinderPanel } from '../components/song/KeyFinderPanel';
import { KeyToolbar } from '../components/song/KeyToolbar';
import { PlaybackControls } from '../components/song/PlaybackControls';
import { TuningTrainer } from '../components/song/TuningTrainer';
import { parseChordPro, transposeSheet } from '../domain/chordpro';
import { keyName, keyPrefersFlats, normalizeOffset, parseKey, transposeKey } from '../domain/keys';
import { activeChordAt, activeTimingAt, internalPlaybackLengthMs, melodyTimeFromVideo } from '../domain/sync';
import { errorMessage, useAsync } from '../hooks/useAsync';
import { usePlaybackTime } from '../hooks/usePlaybackTime';
import { isDemoMode } from '../lib/supabase';
import { InternalClock, type PlaybackController } from '../player/clock';
import { MelodyGuideController } from '../player/melodyGuide';
import { YouTubePlayer } from '../player/YouTubePlayer';
import { NotFoundContent } from './NotFoundPage';

type SongTab = 'sheet' | 'key' | 'tuning';

const TABS: { id: SongTab; label: string }[] = [
  { id: 'sheet', label: 'Cifra' },
  { id: 'key', label: 'Descobrir meu tom' },
  { id: 'tuning', label: 'Treinar afinação' },
];

/** Plays a little before the line so the singer can prepare. */
const SEEK_LEAD_MS = 500;

function SaveKeyButton({ songId, offset, capo, saved, onSaved }: {
  songId: number;
  offset: number;
  capo: number;
  saved: UserSongKey | null;
  onSaved: (key: UserSongKey) => void;
}) {
  const { session } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isDemoMode) {
    return null;
  }
  if (!session) {
    return (
      <Link to={`/entrar?returnUrl=${encodeURIComponent(window.location.pathname)}`} className="small link-brand">
        Entre para salvar seu tom
      </Link>
    );
  }
  const unchanged = saved !== null && saved.semitoneOffset === offset && saved.capo === capo;

  async function handleSave() {
    if (!session) {
      return;
    }
    setSaving(true);
    setError(null);
    const key = { songId, semitoneOffset: offset, capo };
    try {
      await saveUserSongKey(session.user.id, key);
      onSaved(key);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="text-end">
      <button type="button" className="btn btn-sm btn-outline-brand" disabled={saving || unchanged} onClick={handleSave}>
        {unchanged ? 'Tom salvo' : saving ? 'Salvando...' : 'Salvar meu tom'}
      </button>
      {error && <div className="small text-danger mt-1">{error}</div>}
    </div>
  );
}

function SongView({ details }: { details: SongDetails }) {
  const { song, chordSheet, melody, melodyRange, timings } = details;
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const originalKey = useMemo(() => parseKey(song.originalKey) ?? { tonic: 0, minor: false }, [song.originalKey]);
  const sheet = useMemo(() => parseChordPro(chordSheet), [chordSheet]);

  const [offset, setOffset] = useState(0);
  const [capo, setCapo] = useState(0);
  const [savedKey, setSavedKey] = useState<UserSongKey | null>(null);
  const [tab, setTab] = useState<SongTab>('sheet');
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    setSavedKey(null);
    if (!userId || isDemoMode) {
      return;
    }
    let active = true;
    getUserSongKey(song.id)
      .then((key) => {
        if (active && key) {
          setSavedKey(key);
          setOffset(normalizeOffset(key.semitoneOffset));
          setCapo(key.capo);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [song.id, userId]);

  // Playback: YouTube when the song has a video, otherwise an internal clock with a synthesized guide melody.
  const hasVideo = Boolean(song.youtubeVideoId);
  const [videoController, setVideoController] = useState<PlaybackController | null>(null);
  const guide = useMemo(() => {
    if (hasVideo) {
      return null;
    }
    const length = internalPlaybackLengthMs(melody, timings);
    return length === null ? null : new MelodyGuideController(new InternalClock(length), melody ?? []);
  }, [hasVideo, melody, timings]);
  useEffect(() => () => guide?.dispose(), [guide]);

  const controller: PlaybackController | null = hasVideo ? videoController : guide;
  const offsetMs = hasVideo ? song.youtubeOffsetMs : 0;
  const playback = usePlaybackTime(controller);
  const melodyTime = melodyTimeFromVideo(playback.timeMs, offsetMs);
  const started = playback.playing || playback.timeMs > 0;
  const activeTiming = started ? activeTimingAt(timings, melodyTime) : null;
  const activeChord = activeTiming ? activeChordAt(activeTiming, melodyTime) : null;

  const targetKey = transposeKey(originalKey, offset);
  const shapeKey = transposeKey(targetKey, -capo);
  const shapePrefersFlats = keyPrefersFlats(shapeKey);
  const displayedSheet = useMemo(
    () => transposeSheet(sheet, normalizeOffset(offset - capo), shapePrefersFlats),
    [sheet, offset, capo, shapePrefersFlats],
  );

  const timedLines = useMemo(() => new Set(timings.map((timing) => timing.lineIndex)), [timings]);
  const handleLineClick = useCallback(
    (lineIndex: number) => {
      const timing = timings.find((entry) => entry.lineIndex === lineIndex);
      if (!controller || !timing) {
        return;
      }
      controller.seekTo(Math.max(0, timing.startMs + offsetMs - SEEK_LEAD_MS));
      if (!controller.isPlaying()) {
        controller.play();
      }
    },
    [controller, timings, offsetMs],
  );

  function applyDetectedOffset(detected: number) {
    setOffset(detected);
    setCapo(0);
    setTab('sheet');
  }

  const hasPlayer = hasVideo || guide !== null;

  return (
    <>
      <div className="mb-3">
        <h1 className="h3 mb-0">{song.title}</h1>
        <Link to={`/${song.artist.slug}`} className="link-secondary">
          {song.artist.name}
        </Link>
        {song.status === 'draft' && <span className="badge text-bg-warning ms-2">rascunho</span>}
      </div>

      <div className="row g-4">
        {hasPlayer && (
          <div className="col-lg-4 order-lg-2">
            <div className="player-card panel sticky-lg-top">
              {hasVideo ? (
                <YouTubePlayer videoId={song.youtubeVideoId!} onReady={setVideoController} />
              ) : (
                <div className="guide-banner small text-secondary mb-2">
                  Sem vídeo: tocando a melodia guia sintetizada (tom original, {keyName(originalKey)}).
                </div>
              )}
              <div className="mt-2">
                <PlaybackControls controller={controller} playback={playback} />
              </div>
              {timings.length > 0 && (
                <div className="form-check form-switch small mt-2 mb-0">
                  <input
                    id="auto-scroll"
                    className="form-check-input"
                    type="checkbox"
                    checked={autoScroll}
                    onChange={(event) => setAutoScroll(event.target.checked)}
                  />
                  <label htmlFor="auto-scroll" className="form-check-label">
                    Rolar a cifra junto com a música
                  </label>
                </div>
              )}
              {hasVideo && timings.length === 0 && (
                <p className="small text-secondary mt-2 mb-0">A sincronização desta cifra com o vídeo ainda não está pronta.</p>
              )}
            </div>
          </div>
        )}

        <div className={hasPlayer ? 'col-lg-8 order-lg-1' : 'col-12'}>
          <KeyToolbar
            originalKey={originalKey}
            offset={offset}
            capo={capo}
            onOffsetChange={setOffset}
            onCapoChange={setCapo}
            actions={
              <SaveKeyButton songId={song.id} offset={offset} capo={capo} saved={savedKey} onSaved={setSavedKey} />
            }
          />

          <ul className="nav nav-tabs mt-3" role="tablist">
            {TABS.map((entry) => (
              <li key={entry.id} className="nav-item" role="presentation">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === entry.id}
                  className={`nav-link${tab === entry.id ? ' active' : ''}`}
                  onClick={() => setTab(entry.id)}
                >
                  {entry.label}
                </button>
              </li>
            ))}
          </ul>

          <div className="tab-body pt-3">
            {tab === 'key' && (
              <div className="mb-4">
                <KeyFinderPanel
                  originalKey={originalKey}
                  melody={melody}
                  melodyRange={melodyRange}
                  onBeforeStart={() => controller?.pause()}
                  onApply={applyDetectedOffset}
                />
              </div>
            )}
            {tab === 'tuning' && (
              <div className="mb-4">
                <TuningTrainer
                  melody={melody}
                  controller={controller}
                  offsetMs={offsetMs}
                  preferFlats={keyPrefersFlats(originalKey)}
                />
              </div>
            )}
            <ChordSheetView
              sheet={displayedSheet}
              activeLineIndex={activeTiming?.lineIndex ?? null}
              activeChordPosition={activeChord}
              autoScroll={autoScroll && playback.playing}
              onLineClick={controller ? handleLineClick : undefined}
              clickableLines={timedLines}
            />
          </div>
        </div>
      </div>
    </>
  );
}

export function SongPage() {
  const { artistSlug = '', songSlug = '' } = useParams();
  const { data, error, loading } = useAsync(() => getSongDetails(artistSlug, songSlug), [artistSlug, songSlug]);

  if (loading) {
    return <LoadingState />;
  }
  if (error) {
    return <ErrorAlert message={error} />;
  }
  if (!data) {
    return <NotFoundContent message="Música não encontrada." />;
  }
  return <SongView key={data.song.id} details={data} />;
}
