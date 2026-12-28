/** Reference melody of a song: one note at a time, times relative to the admin's audio file. */
export interface MelodyNote {
  startMs: number;
  durationMs: number;
  /** MIDI note number (60 = C4). */
  midi: number;
}

export interface NoteRange {
  low: number;
  high: number;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Validates melody notes read from the database or a JSON file and returns them sorted by start.
 * Throws with a readable message when the data is not in the expected format.
 */
export function parseMelodyNotes(value: unknown): MelodyNote[] {
  if (!Array.isArray(value)) {
    throw new Error('A melodia deve ser uma lista de notas.');
  }
  const notes = value.map((item, position) => {
    const note = item as Record<string, unknown>;
    if (
      !note ||
      !isFiniteNumber(note.startMs) ||
      !isFiniteNumber(note.durationMs) ||
      !isFiniteNumber(note.midi) ||
      note.startMs < 0 ||
      note.durationMs <= 0 ||
      note.midi < 0 ||
      note.midi > 127
    ) {
      throw new Error(`Nota ${position + 1} inválida: use { startMs, durationMs, midi }.`);
    }
    return { startMs: note.startMs, durationMs: note.durationMs, midi: note.midi };
  });
  return notes.sort((a, b) => a.startMs - b.startMs);
}

export function melodyRange(notes: readonly MelodyNote[]): NoteRange | null {
  if (notes.length === 0) {
    return null;
  }
  let low = Infinity;
  let high = -Infinity;
  for (const note of notes) {
    low = Math.min(low, note.midi);
    high = Math.max(high, note.midi);
  }
  return { low, high };
}
