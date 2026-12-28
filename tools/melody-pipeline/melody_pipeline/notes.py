"""Turns the polyphonic Basic Pitch output into a singable, one-note-at-a-time melody."""

from __future__ import annotations

import heapq
from dataclasses import dataclass
from typing import Iterable

MIN_NOTE_MS = 80
MERGE_GAP_MS = 50
# Basic Pitch also reports breath noise and harmonics far outside the human voice.
LOWEST_VOICE_MIDI = 36  # C2
HIGHEST_VOICE_MIDI = 96  # C7


@dataclass(frozen=True)
class RawNote:
    start_ms: float
    end_ms: float
    midi: int
    amplitude: float


@dataclass(frozen=True)
class MelodyNote:
    start_ms: int
    duration_ms: int
    midi: int

    def to_json(self) -> dict[str, int]:
        return {"startMs": self.start_ms, "durationMs": self.duration_ms, "midi": self.midi}


@dataclass
class _Note:
    start: float
    end: float
    midi: int
    amplitude: float

    @property
    def duration(self) -> float:
        return self.end - self.start


def clean_monophonic(
    notes: Iterable[RawNote],
    min_duration_ms: float = MIN_NOTE_MS,
    merge_gap_ms: float = MERGE_GAP_MS,
    lowest_midi: int = LOWEST_VOICE_MIDI,
    highest_midi: int = HIGHEST_VOICE_MIDI,
) -> list[MelodyNote]:
    """Keeps one note at a time.

    1. Drops notes outside the voice range or shorter than min_duration_ms.
    2. Resolves overlaps: the louder note keeps the overlapping time, the other one is cut.
    3. Merges consecutive notes of the same pitch separated by less than merge_gap_ms.
    """
    pending = [
        (note.start_ms, -note.amplitude, order, _Note(note.start_ms, note.end_ms, int(note.midi), note.amplitude))
        for order, note in enumerate(notes)
        if lowest_midi <= note.midi <= highest_midi and note.end_ms - note.start_ms >= min_duration_ms
    ]
    heapq.heapify(pending)
    next_order = len(pending)

    kept: list[_Note] = []
    while pending:
        _, _, _, note = heapq.heappop(pending)
        if kept and note.start < kept[-1].end:
            previous = kept[-1]
            if note.amplitude > previous.amplitude:
                # A louder note in the middle of a held note: the held note resumes after it.
                if previous.end - note.end >= min_duration_ms:
                    tail = _Note(note.end, previous.end, previous.midi, previous.amplitude)
                    heapq.heappush(pending, (tail.start, -tail.amplitude, next_order, tail))
                    next_order += 1
                previous.end = note.start
                if previous.duration < min_duration_ms:
                    kept.pop()
            else:
                # Requeued so notes keep being processed in start order.
                note.start = previous.end
                if note.duration >= min_duration_ms:
                    heapq.heappush(pending, (note.start, -note.amplitude, next_order, note))
                    next_order += 1
                continue
        kept.append(note)

    merged: list[_Note] = []
    for note in kept:
        if merged and merged[-1].midi == note.midi and note.start - merged[-1].end < merge_gap_ms:
            merged[-1].end = max(merged[-1].end, note.end)
            merged[-1].amplitude = max(merged[-1].amplitude, note.amplitude)
        else:
            merged.append(note)

    result: list[MelodyNote] = []
    for note in merged:
        start = max(0, round(note.start))
        if result:
            start = max(start, result[-1].start_ms + result[-1].duration_ms)
        duration = round(note.end) - start
        if duration > 0:
            result.append(MelodyNote(start, duration, note.midi))
    return result


def melody_range(notes: Iterable[MelodyNote]) -> tuple[int, int] | None:
    pitches = [note.midi for note in notes]
    if not pitches:
        return None
    return min(pitches), max(pitches)
