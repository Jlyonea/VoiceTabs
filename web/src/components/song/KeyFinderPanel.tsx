import { useRef, useState } from 'react';
import type { PitchFrame } from '../../audio/pitchAnalysis';
import { usePitchTracker } from '../../hooks/usePitchTracker';
import {
  detectKeyOffset,
  MINIMUM_VOICED_MS,
  RECOMMENDED_VOICED_MS,
  type KeyDetectionResult,
  type VoiceFrame,
} from '../../domain/keyDetection';
import { keyName, keyPrefersFlats, normalizeOffset, transposeKey, type MusicalKey } from '../../domain/keys';
import type { MelodyNote, NoteRange } from '../../domain/melody';
import { midiToNoteName, solfegeName } from '../../domain/notes';
import { ErrorAlert } from '../common/Feedback';
import { formatOffset } from './KeyToolbar';

interface KeyFinderPanelProps {
  originalKey: MusicalKey;
  melody: readonly MelodyNote[] | null;
  melodyRange: NoteRange | null;
  /** Called before recording so the video does not leak into the microphone. */
  onBeforeStart?: () => void;
  onApply: (offset: number) => void;
}

function describeRange(range: NoteRange, preferFlats: boolean): string {
  return `${midiToNoteName(range.low, preferFlats)} a ${midiToNoteName(range.high, preferFlats)}`;
}

function confidenceLabel(confidence: number): { text: string; className: string } {
  if (confidence >= 0.6) {
    return { text: 'alta', className: 'text-success' };
  }
  if (confidence >= 0.3) {
    return { text: 'média', className: 'text-warning-emphasis' };
  }
  return { text: 'baixa', className: 'text-danger' };
}

/**
 * "Descobrir meu tom": the user sings a cappella in the key that feels natural and the
 * site finds the transposition of the song that matches the voice.
 */
export function KeyFinderPanel({ originalKey, melody, melodyRange, onBeforeStart, onApply }: KeyFinderPanelProps) {
  const framesRef = useRef<VoiceFrame[]>([]);
  const [voicedMs, setVoicedMs] = useState(0);
  const [result, setResult] = useState<KeyDetectionResult | null>(null);
  const [selectedOffset, setSelectedOffset] = useState(0);

  const tracker = usePitchTracker((frame: PitchFrame, smoothed) => {
    if (frame.voiced && smoothed !== null) {
      framesRef.current.push({ midi: smoothed, weight: frame.durationMs });
      setVoicedMs((value) => value + frame.durationMs);
    }
  });
  const listening = tracker.status === 'listening' || tracker.status === 'starting';

  async function handleStart() {
    onBeforeStart?.();
    framesRef.current = [];
    setVoicedMs(0);
    setResult(null);
    await tracker.start();
  }

  function handleStop() {
    tracker.stop();
    if (framesRef.current.length === 0) {
      return;
    }
    const detected = detectKeyOffset({
      frames: framesRef.current,
      originalKey,
      melody,
      melodyNoteRange: melodyRange,
    });
    setResult(detected);
    setSelectedOffset(detected.offset);
  }

  const progress = Math.min(100, Math.round((voicedMs / RECOMMENDED_VOICED_MS) * 100));
  const canFinish = voicedMs >= MINIMUM_VOICED_MS;
  const selectedKey = transposeKey(originalKey, selectedOffset);
  const preferFlats = keyPrefersFlats(selectedKey);
  const alternatives = result
    ? result.scores.filter((entry) => normalizeOffset(entry.offset) !== selectedOffset).slice(0, 2)
    : [];

  return (
    <div className="panel">
      <h2 className="h5">Descobrir meu tom</h2>
      <ol className="small text-secondary ps-3 mb-3">
        <li>Clique em começar e permita o uso do microfone.</li>
        <li>
          Cante a música <strong>sem acompanhamento</strong> (pode ser o refrão), no tom em que você se sente confortável.
        </li>
        <li>Cante pelo menos {Math.round(RECOMMENDED_VOICED_MS / 1000)} segundos e clique em terminar.</li>
      </ol>
      {!melody && (
        <div className="alert alert-info small py-2">
          Esta música ainda não tem melodia de referência; o tom é estimado pelas notas que você canta (resultado menos preciso).
        </div>
      )}
      <ErrorAlert message={tracker.error} />

      {listening ? (
        <div>
          <div className="d-flex align-items-center gap-3 mb-2">
            <span className="recording-dot" aria-hidden="true" />
            <span className="fs-4 fw-semibold live-note">
              {tracker.midi !== null ? `${solfegeName(tracker.midi)} (${midiToNoteName(tracker.midi)})` : '...'}
            </span>
          </div>
          <div
            className="progress mb-2"
            role="progressbar"
            aria-label="Tempo cantado"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="progress-bar bg-brand" style={{ width: `${progress}%` }} />
          </div>
          <div className="d-flex align-items-center gap-2">
            <button type="button" className="btn btn-brand" onClick={handleStop} disabled={!canFinish}>
              Terminar e descobrir o tom
            </button>
            <button type="button" className="btn btn-link link-secondary" onClick={() => tracker.stop()}>
              Cancelar
            </button>
            {!canFinish && <span className="small text-secondary">Continue cantando...</span>}
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-brand" onClick={handleStart}>
          {result ? 'Cantar de novo' : 'Começar a cantar'}
        </button>
      )}

      {result && !listening && (
        <div className="key-result mt-4">
          <div className="d-flex flex-wrap align-items-center gap-3">
            <div>
              <div className="small text-secondary">Seu tom</div>
              <div className="display-6 fw-semibold text-brand">{keyName(selectedKey)}</div>
              <div className="small text-secondary">{formatOffset(selectedOffset)}</div>
            </div>
            <div className="btn-group btn-group-sm" role="group" aria-label="Ajustar o tom encontrado">
              <button type="button" className="btn btn-outline-secondary" onClick={() => setSelectedOffset(normalizeOffset(selectedOffset - 1))}>
                −½
              </button>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setSelectedOffset(normalizeOffset(selectedOffset + 1))}>
                +½
              </button>
            </div>
            <button type="button" className="btn btn-brand ms-auto" onClick={() => onApply(selectedOffset)}>
              Usar este tom na cifra
            </button>
          </div>
          <ul className="small mt-3 mb-0">
            <li>
              Confiança:{' '}
              <span className={confidenceLabel(result.confidence).className}>{confidenceLabel(result.confidence).text}</span>
              {result.confidence < 0.3 && ' (cante um trecho maior e mais firme para melhorar)'}
            </li>
            {result.vocalRange && <li>Sua extensão confortável: {describeRange(result.vocalRange, preferFlats)}</li>}
            {result.fitsRange === false && selectedOffset === result.offset && (
              <li className="text-warning-emphasis">
                A melodia neste tom pode sair um pouco da sua extensão; experimente ajustar meio tom.
              </li>
            )}
            {alternatives.length > 0 && (
              <li>
                Outras possibilidades:{' '}
                {alternatives.map((entry, position) => (
                  <span key={entry.offset}>
                    {position > 0 && ', '}
                    <button
                      type="button"
                      className="btn btn-link btn-sm link-brand p-0 align-baseline"
                      onClick={() => setSelectedOffset(normalizeOffset(entry.offset))}
                    >
                      {keyName(transposeKey(originalKey, entry.offset))}
                    </button>
                  </span>
                ))}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
