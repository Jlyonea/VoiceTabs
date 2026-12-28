"""Builds the JSON uploaded to Supabase (same shape as the web app types)."""

from __future__ import annotations

from typing import Any, Sequence

from melody_pipeline.alignment import LineTiming
from melody_pipeline.notes import MelodyNote, melody_range


def build_result(song_id: int, source: str, notes: Sequence[MelodyNote], timings: Sequence[LineTiming]) -> dict[str, Any]:
    note_range = melody_range(notes)
    if note_range is None:
        raise ValueError("Nenhuma nota foi detectada na voz.")
    return {
        "songId": song_id,
        "source": source,
        "rangeLow": note_range[0],
        "rangeHigh": note_range[1],
        "notes": [note.to_json() for note in notes],
        "timings": [timing.to_json() for timing in timings],
    }
