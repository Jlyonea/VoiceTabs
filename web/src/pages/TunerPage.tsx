import { ErrorAlert } from '../components/common/Feedback';
import { PageHeader } from '../components/common/PageHeader';
import { CentsMeter } from '../components/song/CentsMeter';
import { describeFrequency, midiToFrequency, midiToNoteName, solfegeName } from '../domain/notes';
import { usePitchTracker } from '../hooks/usePitchTracker';

/** Free voice tuner: shows the note being sung and how far it is from the closest semitone. */
export function TunerPage() {
  const tracker = usePitchTracker();
  const listening = tracker.status === 'listening' || tracker.status === 'starting';
  const reading = tracker.midi !== null ? describeFrequency(midiToFrequency(tracker.midi)) : null;

  return (
    <>
      <PageHeader title="Afinador de voz" subtitle="Cante uma nota sustentada e veja se ela está afinada." />
      <div className="panel tuner-panel mx-auto text-center">
        <ErrorAlert message={tracker.error} />
        <div className="tuner-note">{reading ? solfegeName(reading.nearestMidi) : '—'}</div>
        <div className="text-secondary mb-3">
          {reading ? `${midiToNoteName(reading.nearestMidi)} · ${midiToFrequency(tracker.midi!).toFixed(1)} Hz` : listening ? 'Cante uma nota...' : '\u00a0'}
        </div>
        <CentsMeter cents={reading ? reading.cents : null} range={50} tolerance={10} />
        <div className="mt-4">
          {listening ? (
            <button type="button" className="btn btn-outline-secondary" onClick={() => tracker.stop()}>
              Desligar microfone
            </button>
          ) : (
            <button type="button" className="btn btn-brand" onClick={() => void tracker.start()}>
              Ligar microfone
            </button>
          )}
        </div>
        <p className="small text-secondary mt-3 mb-0">O áudio é analisado no seu navegador e não é gravado nem enviado.</p>
      </div>
    </>
  );
}
