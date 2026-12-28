"""ChordPro subset parser; mirrors web/src/domain/chordpro.ts (see docs/chord-format.md).

Only content lines matter here: their sequential index is the key of song_line_timings,
so the rules below must stay identical to the TypeScript parser. The shared fixture
docs/fixtures/chordpro-lines.json is checked by the tests of both sides.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

DIRECTIVE_PATTERN = re.compile(r"^\s*\{\s*([A-Za-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$")
CHORD_TOKEN_PATTERN = re.compile(r"\[([^\]]*)\]")
WORD_PATTERN = re.compile(r"[^\W_]+")


@dataclass(frozen=True)
class Segment:
    chord: str | None
    text: str


@dataclass(frozen=True)
class ContentLine:
    index: int
    kind: str  # "lyrics" or "chords"
    segments: tuple[Segment, ...]

    @property
    def lyrics(self) -> str:
        return " ".join("".join(segment.text for segment in self.segments).split())

    @property
    def chords(self) -> list[str]:
        return [segment.chord for segment in self.segments if segment.chord]

    @property
    def words(self) -> list[str]:
        return normalize_words("".join(segment.text for segment in self.segments))

    def chord_word_positions(self) -> list[int]:
        """Index of the word each chord falls on; len(words) means "after the last word"."""
        positions: list[int] = []
        prefix = ""
        for segment in self.segments:
            if segment.chord:
                folded_prefix = fold_text(prefix)
                folded_text = fold_text(segment.text)
                words_before = len(WORD_PATTERN.findall(folded_prefix))
                inside_word = (
                    words_before > 0
                    and WORD_PATTERN.match(folded_prefix[-1:]) is not None
                    and WORD_PATTERN.match(folded_text[:1]) is not None
                )
                positions.append(words_before - 1 if inside_word else words_before)
            prefix += segment.text
        return positions


def fold_text(text: str) -> str:
    """Lowercase without accents, so "Coração" and "coracao" compare equal."""
    decomposed = unicodedata.normalize("NFD", text)
    return "".join(char for char in decomposed if not unicodedata.combining(char)).lower()


def normalize_words(text: str) -> list[str]:
    return WORD_PATTERN.findall(fold_text(text))


def parse_content_segments(line: str) -> tuple[Segment, ...]:
    segments: list[Segment] = []
    last_index = 0
    current_chord: str | None = None
    for match in CHORD_TOKEN_PATTERN.finditer(line):
        text = line[last_index : match.start()]
        if current_chord is not None or text:
            segments.append(Segment(current_chord, text))
        current_chord = match.group(1).strip()
        last_index = match.end()
    rest = line[last_index:]
    if current_chord is not None or rest:
        segments.append(Segment(current_chord, rest))
    return tuple(segments)


def parse_content_lines(source: str) -> list[ContentLine]:
    lines: list[ContentLine] = []
    for raw_line in re.sub(r"\r\n?", "\n", source).split("\n"):
        line = raw_line.rstrip()
        if line.lstrip().startswith("#"):
            continue
        if DIRECTIVE_PATTERN.match(line):
            continue
        if not line.strip():
            continue
        segments = parse_content_segments(line)
        has_lyrics = any(segment.text.strip() for segment in segments)
        lines.append(ContentLine(len(lines), "lyrics" if has_lyrics else "chords", segments))
    return lines
