import type { ReactNode } from 'react';
import { MAX_CAPO, suggestCapo } from '../../domain/capo';
import { keyName, keysWithSameMode, normalizeOffset, offsetBetweenKeys, transposeKey, type MusicalKey } from '../../domain/keys';

interface KeyToolbarProps {
  originalKey: MusicalKey;
  /** Semitones between the original key and the key the user sings (-5..+6). */
  offset: number;
  capo: number;
  onOffsetChange: (offset: number) => void;
  onCapoChange: (capo: number) => void;
  /** Rendered at the end (save button). */
  actions?: ReactNode;
}

/** "meio tom acima", "1 tom e meio abaixo"... */
export function formatOffset(offset: number): string {
  if (offset === 0) {
    return 'tom original';
  }
  const semitones = Math.abs(offset);
  const whole = Math.floor(semitones / 2);
  const half = semitones % 2 === 1;
  let amount: string;
  if (whole === 0) {
    amount = 'meio tom';
  } else {
    amount = `${whole} ${whole === 1 ? 'tom' : 'tons'}${half ? ' e meio' : ''}`;
  }
  return `${amount} ${offset > 0 ? 'acima' : 'abaixo'}`;
}

export function KeyToolbar({ originalKey, offset, capo, onOffsetChange, onCapoChange, actions }: KeyToolbarProps) {
  const targetKey = transposeKey(originalKey, offset);
  const shapeKey = transposeKey(targetKey, -capo);
  const suggestion = suggestCapo(targetKey);

  return (
    <div className="key-toolbar panel">
      <div className="d-flex flex-wrap align-items-end gap-3">
        <div>
          <div className="small text-secondary">Tom original</div>
          <div className="fw-semibold fs-5">{keyName(originalKey)}</div>
        </div>
        <div>
          <label htmlFor="key-select" className="small text-secondary d-block">
            Tom da cifra
          </label>
          <div className="input-group input-group-sm">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => onOffsetChange(normalizeOffset(offset - 1))}
              aria-label="Meio tom abaixo"
            >
              −½
            </button>
            <select
              id="key-select"
              className="form-select form-select-sm fw-semibold"
              value={targetKey.tonic}
              onChange={(event) =>
                onOffsetChange(offsetBetweenKeys(originalKey, { tonic: Number(event.target.value), minor: originalKey.minor }))
              }
            >
              {keysWithSameMode(originalKey).map((key) => (
                <option key={key.tonic} value={key.tonic}>
                  {keyName(key)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => onOffsetChange(normalizeOffset(offset + 1))}
              aria-label="Meio tom acima"
            >
              +½
            </button>
          </div>
          <div className="small text-secondary mt-1">{formatOffset(offset)}</div>
        </div>
        <div>
          <label htmlFor="capo-select" className="small text-secondary d-block">
            Capotraste
          </label>
          <select
            id="capo-select"
            className="form-select form-select-sm"
            value={capo}
            onChange={(event) => onCapoChange(Number(event.target.value))}
          >
            <option value={0}>Sem capotraste</option>
            {Array.from({ length: MAX_CAPO }, (_, position) => position + 1).map((fret) => (
              <option key={fret} value={fret}>
                Casa {fret}
              </option>
            ))}
          </select>
          <div className="small text-secondary mt-1">
            {capo > 0 ? `formas de ${keyName(shapeKey)}` : '\u00a0'}
          </div>
        </div>
        {suggestion.capo !== capo && suggestion.capo > 0 && (
          <button type="button" className="btn btn-sm btn-link link-brand px-0 mb-4" onClick={() => onCapoChange(suggestion.capo)}>
            Mais fácil: capotraste na casa {suggestion.capo} (formas de {keyName(suggestion.shapeKey)})
          </button>
        )}
        {offset !== 0 && (
          <button type="button" className="btn btn-sm btn-link link-secondary px-0 mb-4" onClick={() => onOffsetChange(0)}>
            Voltar ao tom original
          </button>
        )}
        {actions && <div className="ms-auto mb-4">{actions}</div>}
      </div>
    </div>
  );
}
