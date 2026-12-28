"""Aligns the words recognized in the vocals with the chord sheet lines."""

from __future__ import annotations

from dataclasses import dataclass
from difflib import SequenceMatcher
from typing import Sequence

from melody_pipeline.chordpro import ContentLine, normalize_words

# Used when there is no recognized word to interpolate from.
TYPICAL_WORD_MS = 300
CHORD_LINE_MS = 4000
MIN_MATCHED_RATIO = 0.3


class AlignmentError(RuntimeError):
    pass


@dataclass(frozen=True)
class Word:
    text: str
    start_ms: int
    end_ms: int


@dataclass(frozen=True)
class LineTiming:
    line_index: int
    start_ms: int
    chord_times: list[int | None]

    def to_json(self) -> dict[str, object]:
        return {"lineIndex": self.line_index, "startMs": self.start_ms, "chordTimes": self.chord_times}


@dataclass(frozen=True)
class AlignmentResult:
    timings: list[LineTiming]
    matched_ratio: float


@dataclass
class _Span:
    start: float
    end: float


def _heard_tokens(words: Sequence[Word]) -> tuple[list[str], list[_Span]]:
    """Splits recognized words into tokens ("d'água" -> "d", "agua"), sharing the word time."""
    tokens: list[str] = []
    spans: list[_Span] = []
    for word in words:
        parts = normalize_words(word.text)
        if not parts:
            continue
        step = (word.end_ms - word.start_ms) / len(parts)
        for position, part in enumerate(parts):
            tokens.append(part)
            spans.append(_Span(word.start_ms + step * position, word.start_ms + step * (position + 1)))
    return tokens, spans


def _fill_missing(spans: list[_Span | None]) -> list[_Span]:
    """Interpolates the time of sheet words that were not recognized."""
    known = [index for index, span in enumerate(spans) if span is not None]
    if not known:
        raise AlignmentError("Nenhuma palavra da cifra foi reconhecida no áudio.")
    filled: list[_Span] = []
    for index, span in enumerate(spans):
        if span is not None:
            filled.append(span)
            continue
        previous = max((k for k in known if k < index), default=None)
        following = min((k for k in known if k > index), default=None)
        if previous is not None and following is not None:
            before, after = spans[previous], spans[following]
            assert before is not None and after is not None
            step = (after.start - before.end) / (following - previous)
            start = before.end + step * (index - previous - 1)
            filled.append(_Span(start, start + max(step, 0)))
        elif following is not None:
            after = spans[following]
            assert after is not None
            start = max(0.0, after.start - TYPICAL_WORD_MS * (following - index))
            filled.append(_Span(start, start + TYPICAL_WORD_MS))
        else:
            before = spans[previous] if previous is not None else None
            assert before is not None
            start = before.end + TYPICAL_WORD_MS * (index - previous - 1)
            filled.append(_Span(start, start + TYPICAL_WORD_MS))
    return filled


def _spread(start: float, end: float, count: int) -> list[float]:
    if count == 0:
        return []
    step = max(end - start, 0) / count
    return [start + step * position for position in range(count)]


def align_lines(lines: Sequence[ContentLine], words: Sequence[Word]) -> AlignmentResult:
    """Start time of every content line and of each chord, in milliseconds of the audio.

    Lyrics lines are timed by their words; lines with chords only are spread over the gap
    between the surrounding lyrics lines.
    """
    sheet_tokens: list[str] = []
    owners: list[tuple[int, int]] = []
    for line_position, line in enumerate(lines):
        for word_position, token in enumerate(line.words):
            sheet_tokens.append(token)
            owners.append((line_position, word_position))
    if not sheet_tokens:
        raise AlignmentError("A cifra não tem letra para alinhar com o áudio.")

    heard, heard_spans = _heard_tokens(words)
    matcher = SequenceMatcher(None, sheet_tokens, heard, autojunk=False)
    spans: list[_Span | None] = [None] * len(sheet_tokens)
    matched = 0
    for block in matcher.get_matching_blocks():
        for offset in range(block.size):
            spans[block.a + offset] = heard_spans[block.b + offset]
            matched += 1
    filled = _fill_missing(spans)

    line_words: dict[int, list[_Span]] = {}
    for (line_position, _), span in zip(owners, filled):
        line_words.setdefault(line_position, []).append(span)

    starts: list[float | None] = [None] * len(lines)
    chord_times: list[list[float]] = [[] for _ in lines]
    for line_position, line in enumerate(lines):
        spans_of_line = line_words.get(line_position)
        if not spans_of_line:
            continue
        starts[line_position] = spans_of_line[0].start
        chord_times[line_position] = [
            spans_of_line[position].start if position < len(spans_of_line) else spans_of_line[-1].end
            for position in line.chord_word_positions()
        ]

    _time_chord_only_lines(lines, starts, chord_times, line_words)

    timings: list[LineTiming] = []
    floor = 0
    for line, start, times in zip(lines, starts, chord_times):
        assert start is not None
        line_start = max(floor, round(start))
        rounded = [max(line_start, round(time)) for time in times]
        timings.append(LineTiming(line.index, line_start, list(rounded)))
        floor = line_start
    return AlignmentResult(timings, matched / len(sheet_tokens))


def _time_chord_only_lines(
    lines: Sequence[ContentLine],
    starts: list[float | None],
    chord_times: list[list[float]],
    line_words: dict[int, list[_Span]],
) -> None:
    position = 0
    while position < len(lines):
        if starts[position] is not None:
            position += 1
            continue
        run_end = position
        while run_end < len(lines) and starts[run_end] is None:
            run_end += 1
        previous_end = line_words[position - 1][-1].end if position > 0 else 0.0
        if run_end < len(lines):
            next_start = starts[run_end]
            assert next_start is not None
        else:
            next_start = previous_end + CHORD_LINE_MS * (run_end - position)
        line_starts = _spread(previous_end, next_start, run_end - position)
        slot = max(next_start - previous_end, 0) / (run_end - position)
        for offset, line_start in enumerate(line_starts):
            index = position + offset
            starts[index] = line_start
            chord_times[index] = _spread(line_start, line_start + slot, len(lines[index].chords))
        position = run_end
