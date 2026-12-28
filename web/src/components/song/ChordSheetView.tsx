import { memo, useEffect, useRef } from 'react';
import type { ChordSheet, SheetLine } from '../../domain/chordpro';

interface ChordSheetViewProps {
  sheet: ChordSheet;
  activeLineIndex?: number | null;
  activeChordPosition?: number | null;
  autoScroll?: boolean;
  /** Called when a line with a known time is clicked (used to seek the player). */
  onLineClick?: (lineIndex: number) => void;
  clickableLines?: ReadonlySet<number>;
}

const SECTION_NAMES: Record<string, string> = {
  verse: 'Estrofe',
  chorus: 'Refrão',
  bridge: 'Ponte',
};

function SheetLineView({
  line,
  active,
  activeChordPosition,
  onClick,
}: {
  line: SheetLine;
  active: boolean;
  activeChordPosition: number | null;
  onClick?: () => void;
}) {
  let chordPosition = -1;
  const className = `sheet-line sheet-line-${line.kind}${active ? ' active' : ''}${onClick ? ' clickable' : ''}`;
  return (
    <div
      className={className}
      data-line-index={line.index}
      onClick={onClick}
      title={onClick ? 'Clique para tocar a partir desta linha' : undefined}
    >
      {line.segments.map((segment, position) => {
        if (segment.chord) {
          chordPosition += 1;
        }
        const chordActive = active && segment.chord && chordPosition === activeChordPosition;
        return (
          <span key={position} className="sheet-segment">
            <span className={`sheet-chord${chordActive ? ' active' : ''}`}>{segment.chord || '\u00a0'}</span>
            {line.kind === 'lyrics' && <span className="sheet-lyric">{segment.text || '\u00a0'}</span>}
          </span>
        );
      })}
    </div>
  );
}

/** Chord sheet with chords above the lyrics; highlights the line being sung. */
export const ChordSheetView = memo(function ChordSheetView({
  sheet,
  activeLineIndex = null,
  activeChordPosition = null,
  autoScroll = false,
  onLineClick,
  clickableLines,
}: ChordSheetViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoScroll || activeLineIndex === null || !containerRef.current) {
      return;
    }
    const element = containerRef.current.querySelector(`[data-line-index="${activeLineIndex}"]`);
    if (element instanceof HTMLElement && typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [activeLineIndex, autoScroll]);

  if (sheet.lineCount === 0) {
    return <p className="text-secondary">Esta música ainda não tem cifra.</p>;
  }

  return (
    <div className="chord-sheet" ref={containerRef}>
      {sheet.sections.map((section, sectionPosition) => (
        <section key={sectionPosition} className={`sheet-section sheet-section-${section.kind}`}>
          {(section.label || section.kind !== 'none') && (
            <h2 className="sheet-section-label">{section.label ?? SECTION_NAMES[section.kind]}</h2>
          )}
          {section.items.map((item, itemPosition) => {
            if (item.type === 'comment') {
              return (
                <p key={itemPosition} className="sheet-comment">
                  {item.text}
                </p>
              );
            }
            if (item.type === 'blank') {
              return <div key={itemPosition} className="sheet-blank" />;
            }
            const index = item.line.index;
            const clickable = onLineClick && (!clickableLines || clickableLines.has(index));
            return (
              <SheetLineView
                key={itemPosition}
                line={item.line}
                active={index === activeLineIndex}
                activeChordPosition={index === activeLineIndex ? activeChordPosition : null}
                onClick={clickable ? () => onLineClick(index) : undefined}
              />
            );
          })}
        </section>
      ))}
    </div>
  );
});
