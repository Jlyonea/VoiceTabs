import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PitchFrame } from '../../audio/pitchAnalysis';
import { usePitchTracker } from '../../hooks/usePitchTracker';
import type { MelodyNote } from '../../domain/melody';
import { midiToNoteName, solfegeName } from '../../domain/notes';
import { melodyTimeFromVideo } from '../../domain/sync';
import {
  addTuningFrame,
  averageAbsCents,
  emptyTuningStats,
  nextNoteAfter,
  noteAt,
  octaveFoldedCents,
  tuningAccuracy,
  tuningDirection,
  type TuningDirection,
  type TuningStats,
} from '../../domain/tuning';
import type { PlaybackController } from '../../player/clock';
import { ErrorAlert } from '../common/Feedback';
import { CentsMeter } from './CentsMeter';

interface TuningTrainerProps {
  melody: readonly MelodyNote[] | null;
  controller: PlaybackController | null;
  /** Video time at which the melody starts (0 for the internal clock). */
  offsetMs: number;
  preferFlats: boolean;
}

interface Reading {
  expected: MelodyNote | null;
  next: MelodyNote | null;
  sungMidi: number | null;
  cents: number | null;
  direction: TuningDirection | null;
}

const EMPTY_READING: Reading = { expected: null, next: null, sungMidi: null, cents: null, direction: null };

const DIRECTION_TEXT: Record<TuningDirection, { label: string; arrow: string; className: string }> = {
  'in-tune': { label: 'Afinado', arrow: '✓', className: 'in-tune' },
  'go-up': { label: 'Suba o tom', arrow: '↑', className: 'go-up' },
  'go-down': { label: 'Desça o tom', arrow: '↓', className: 'go-down' },
};

function noteLabel(midi: number, preferFlats: boolean): string {
  return `${solfegeName(midi, preferFlats)} (${midiToNoteName(midi, preferFlats)})`;
}

/**
 * Tuning trainer in the original key: while the song plays, the voice is compared with the
 * melody note expected at that moment (octave ignored, so any voice type can train).
 */
export function TuningTrainer({ melody, controller, offsetMs, preferFlats }: TuningTrainerProps) {
  const [usingHeadphones, setUsingHeadphones] = useState(false);
  const [reading, setReading] = useState<Reading>(EMPTY_READING);
  const [stats, setStats] = useState<TuningStats>(emptyTuningStats);
  const statsRef = useRef(stats);

  const tracker = usePitchTracker((frame: PitchFrame, smoothed) => {
    if (!melody || !controller) {
      return;
    }
    const time = melodyTimeFromVideo(controller.getTimeMs(), offsetMs);
    const expected = noteAt(melody, time);
    const next = nextNoteAfter(melody, time);
    if (!frame.voiced || smoothed === null || !expected) {
      setReading({ expected, next, sungMidi: smoothed, cents: null, direction: null });
      return;
    }
    const cents = octaveFoldedCents(smoothed, expected.midi);
    setReading({ expected, next, sungMidi: smoothed, cents, direction: tuningDirection(cents) });
    if (controller.isPlaying()) {
      statsRef.current = addTuningFrame(statsRef.current, cents);
      setStats(statsRef.current);
    }
  });
  const listening = tracker.status === 'listening' || tracker.status === 'starting';

  function resetStats() {
    statsRef.current = emptyTuningStats();
    setStats(statsRef.current);
  }

  if (!melody || melody.length === 0) {
    return (
      <div className="panel">
        <h2 className="h5">Treinar afinação</h2>
        <p className="text-secondary mb-0">
          Esta música ainda não tem a melodia extraída, então o treino de afinação não está disponível. Use o{' '}
          <Link to="/afinador" className="link-brand">
            afinador de voz
          </Link>{' '}
          enquanto isso.
        </p>
      </div>
    );
  }

  const direction = reading.direction ? DIRECTION_TEXT[reading.direction] : null;

  return (
    <div className="panel">
      <h2 className="h5">Treinar afinação</h2>
      <p className="small text-secondary">
        Toque a música e cante junto. O treino usa o <strong>tom original</strong> da gravação; a oitava não importa
        (vozes graves e agudas podem treinar).
      </p>
      <ErrorAlert message={tracker.error} />

      {!listening ? (
        <div>
          <div className="form-check mb-3">
            <input
              id="headphones-check"
              className="form-check-input"
              type="checkbox"
              checked={usingHeadphones}
              onChange={(event) => setUsingHeadphones(event.target.checked)}
            />
            <label htmlFor="headphones-check" className="form-check-label">
              Estou usando fones de ouvido (sem eles o microfone capta a música e o resultado fica errado)
            </label>
          </div>
          <button type="button" className="btn btn-brand" disabled={!usingHeadphones} onClick={() => void tracker.start()}>
            Ligar microfone
          </button>
        </div>
      ) : (
        <div>
          <div className="row g-3 align-items-center mb-3">
            <div className="col-sm-4">
              <div className="small text-secondary">Nota da melodia</div>
              <div className="fs-4 fw-semibold">
                {reading.expected ? noteLabel(reading.expected.midi, preferFlats) : '—'}
              </div>
              {reading.next && (
                <div className="small text-secondary">próxima: {noteLabel(reading.next.midi, preferFlats)}</div>
              )}
            </div>
            <div className="col-sm-4">
              <div className="small text-secondary">Você está cantando</div>
              <div className="fs-4 fw-semibold">
                {reading.sungMidi !== null ? noteLabel(reading.sungMidi, preferFlats) : '—'}
              </div>
            </div>
            <div className="col-sm-4">
              <div className={`tuning-direction ${direction?.className ?? 'idle'}`} aria-live="polite">
                <span className="tuning-arrow" aria-hidden="true">
                  {direction?.arrow ?? '·'}
                </span>
                <span>{direction?.label ?? (controller?.isPlaying() ? 'Cante junto' : 'Toque a música')}</span>
              </div>
            </div>
          </div>
          <CentsMeter cents={reading.cents} />
          <div className="d-flex flex-wrap align-items-center gap-3 mt-3">
            <div className="small">
              Acerto: <strong>{tuningAccuracy(stats)}%</strong> · desvio médio: <strong>{averageAbsCents(stats)} cents</strong>
            </div>
            <button type="button" className="btn btn-sm btn-link link-secondary" onClick={resetStats}>
              Zerar placar
            </button>
            <button type="button" className="btn btn-sm btn-outline-secondary ms-auto" onClick={() => tracker.stop()}>
              Desligar microfone
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
