import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { parseChordPro, transposeSheet } from '../../domain/chordpro';
import { ChordSheetView } from './ChordSheetView';
import { formatOffset, KeyToolbar } from './KeyToolbar';

const SHEET = parseChordPro(`{start_of_chorus: Refrão}
[C]Dó ré [G]mi
[F]  [C]
{end_of_chorus}`);

describe('ChordSheetView', () => {
  it('renders chords above the lyrics and highlights the active chord', () => {
    const { container } = render(<ChordSheetView sheet={SHEET} activeLineIndex={0} activeChordPosition={1} />);
    expect(screen.getByText('Refrão')).toBeTruthy();
    const activeLine = container.querySelector('.sheet-line.active');
    expect(activeLine?.getAttribute('data-line-index')).toBe('0');
    expect(container.querySelector('.sheet-chord.active')?.textContent).toBe('G');
  });

  it('shows transposed chords', () => {
    const { container } = render(<ChordSheetView sheet={transposeSheet(SHEET, 2, false)} />);
    const chords = [...container.querySelectorAll('.sheet-chord')].map((element) => element.textContent?.trim());
    expect(chords.filter(Boolean)).toEqual(['D', 'A', 'G', 'D']);
  });

  it('seeks only from lines with known timing', async () => {
    const onLineClick = vi.fn();
    const { container } = render(<ChordSheetView sheet={SHEET} onLineClick={onLineClick} clickableLines={new Set([1])} />);
    const lines = container.querySelectorAll('.sheet-line');
    await userEvent.click(lines[0]);
    await userEvent.click(lines[1]);
    expect(onLineClick).toHaveBeenCalledTimes(1);
    expect(onLineClick).toHaveBeenCalledWith(1);
  });
});

describe('KeyToolbar', () => {
  it('describes the offset in tones', () => {
    expect(formatOffset(0)).toBe('tom original');
    expect(formatOffset(1)).toBe('meio tom acima');
    expect(formatOffset(-2)).toBe('1 tom abaixo');
    expect(formatOffset(3)).toBe('1 tom e meio acima');
    expect(formatOffset(-5)).toBe('2 tons e meio abaixo');
  });

  it('changes the key by half steps and suggests a capo', async () => {
    const onOffsetChange = vi.fn();
    const onCapoChange = vi.fn();
    render(
      <KeyToolbar
        originalKey={{ tonic: 0, minor: false }}
        offset={1}
        capo={0}
        onOffsetChange={onOffsetChange}
        onCapoChange={onCapoChange}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Meio tom acima' }));
    expect(onOffsetChange).toHaveBeenLastCalledWith(2);
    // Db is easier with the capo on fret 1 (C shapes).
    await userEvent.click(screen.getByRole('button', { name: /capotraste na casa 1/ }));
    expect(onCapoChange).toHaveBeenCalledWith(1);
  });
});
