import { mod12 } from './notes';
import type { MusicalKey } from './keys';

// Open-position shapes that beginners play comfortably on guitar.
const EASY_MAJOR_SHAPES = new Set([0, 2, 4, 7, 9]); // C, D, E, G, A
const EASY_MINOR_SHAPES = new Set([2, 4, 9]); // Dm, Em, Am

export const MAX_CAPO = 7;

export interface CapoSuggestion {
  /** Fret of the capo (0 = no capo). */
  capo: number;
  /** Key of the shapes the player uses with the capo on. */
  shapeKey: MusicalKey;
}

export function isEasyKey(key: MusicalKey): boolean {
  const shapes = key.minor ? EASY_MINOR_SHAPES : EASY_MAJOR_SHAPES;
  return shapes.has(mod12(key.tonic));
}

/** Lowest capo position that lets the player use easy shapes to sound in the given key. */
export function suggestCapo(key: MusicalKey, maxCapo = MAX_CAPO): CapoSuggestion {
  for (let capo = 0; capo <= maxCapo; capo += 1) {
    const shapeKey: MusicalKey = { tonic: mod12(key.tonic - capo), minor: key.minor };
    if (isEasyKey(shapeKey)) {
      return { capo, shapeKey };
    }
  }
  return { capo: 0, shapeKey: key };
}
