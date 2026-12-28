import { DEFAULT_TOLERANCE_CENTS, tuningDirection } from '../../domain/tuning';

interface CentsMeterProps {
  /** Distance from the target in cents; null when there is no reading. */
  cents: number | null;
  /** Largest value shown at the edges of the meter. */
  range?: number;
  tolerance?: number;
  label?: string;
}

/** Horizontal meter: the needle is centred when the voice is in tune. */
export function CentsMeter({ cents, range = 100, tolerance = DEFAULT_TOLERANCE_CENTS, label = 'Afinação' }: CentsMeterProps) {
  const clamped = cents === null ? 0 : Math.max(-range, Math.min(range, cents));
  const position = 50 + (clamped / range) * 50;
  const toleranceWidth = (tolerance / range) * 100;
  const direction = cents === null ? null : tuningDirection(cents, tolerance);
  const valueText = cents === null ? 'sem leitura' : `${cents > 0 ? '+' : ''}${Math.round(cents)} cents`;

  return (
    <div
      className="cents-meter"
      role="meter"
      aria-label={label}
      aria-valuemin={-range}
      aria-valuemax={range}
      aria-valuenow={cents === null ? undefined : Math.round(clamped)}
      aria-valuetext={valueText}
    >
      <div className="cents-meter-track">
        <div
          className="cents-meter-zone"
          style={{ left: `${50 - toleranceWidth / 2}%`, width: `${toleranceWidth}%` }}
        />
        <div className="cents-meter-center" />
        {cents !== null && (
          <div className={`cents-meter-needle ${direction ?? ''}`} style={{ left: `${position}%` }} />
        )}
      </div>
      <div className="d-flex justify-content-between small text-secondary mt-1">
        <span>grave</span>
        <span>{valueText}</span>
        <span>agudo</span>
      </div>
    </div>
  );
}
