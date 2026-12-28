"""Chords-above-lyrics to ChordPro converter; mirrors web/src/domain/chordsOverLyrics.ts.

Local song files (web/src/demo/local) may hold a chord sheet copied in the format of chord sites.
The site converts it before reading the lines, so the pipeline must convert it the same way to keep
the line indices of the timings. The shared fixture docs/fixtures/chords-over-lyrics.json is checked
by the tests of both sides.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

# Stricter than a chord parser: only symbols that look like chords, so lyrics ("Agora", "Eu") are not taken as chords.
STRICT_CHORD_PATTERN = re.compile(
	r"^[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\+|-|\d|\(|\)|#|b|/(?=\d))*(?:/[A-G][#b]?)?$"
)
REPEAT_MARK_PATTERN = re.compile(r"^\(?\d+\s*[xX]\)?$|^[xX]\d+$|^\|+$")
KEY_LINE_PATTERN = re.compile(r"^\s*tom\s*:\s*([A-G][#b]?m?)(?![A-Za-z0-9_#])", re.IGNORECASE)
LABEL_LINE_PATTERN = re.compile(r"^\s*\[([^\]]+)\]\s*(.*)$")
TAB_LINE_PATTERN = re.compile(r"^\s*[A-Ga-g]?\s*\|[-0-9|hpbrxX/\\~^.()\s]*$")
DIRECTIVE_PATTERN = re.compile(r"^\s*\{.*\}\s*$")
KEY_PATTERN = re.compile(r"^([A-Ga-g])([#♯b♭]?)(m)?$")

LETTER_PITCH_CLASS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
MAJOR_KEY_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]
MINOR_KEY_NAMES = ["Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "Bbm", "Bm"]


@dataclass(frozen=True)
class ConversionResult:
	source: str
	detected_key: str | None


@dataclass(frozen=True)
class PlacedChord:
	column: int
	token: str


def parse_key(text: str) -> str | None:
	"""Conventional key name ("A#" -> "Bb", "gbm" -> "F#m"), or None when the text is not a key."""
	match = KEY_PATTERN.match(text.strip())
	if not match:
		return None
	tonic = LETTER_PITCH_CLASS[match.group(1).upper()]
	if match.group(2) in ("#", "♯"):
		tonic += 1
	elif match.group(2) in ("b", "♭"):
		tonic -= 1
	names = MINOR_KEY_NAMES if match.group(3) else MAJOR_KEY_NAMES
	return names[tonic % 12]


def is_chord_token(token: str) -> bool:
	return STRICT_CHORD_PATTERN.match(token) is not None


def chord_line(line: str) -> list[PlacedChord] | None:
	placed: list[PlacedChord] = []
	for match in re.finditer(r"\S+", line):
		token = match.group(0)
		if is_chord_token(token):
			placed.append(PlacedChord(match.start(), f"[{token}]"))
		elif REPEAT_MARK_PATTERN.match(token):
			placed.append(PlacedChord(match.start(), token))
		else:
			return None
	return placed if any(item.token.startswith("[") for item in placed) else None


def is_lyrics_line(line: str) -> bool:
	return (
		bool(line.strip())
		and not line.lstrip().startswith("#")
		and not DIRECTIVE_PATTERN.match(line)
		and not LABEL_LINE_PATTERN.match(line)
		and not TAB_LINE_PATTERN.match(line)
		and "[" not in line
		and chord_line(line) is None
	)


def chords_only(placed: list[PlacedChord]) -> str:
	return "  ".join(item.token for item in placed)


def merge_chords(placed: list[PlacedChord], lyrics: str) -> str:
	result = lyrics.ljust(max(item.column for item in placed))
	for item in reversed(placed):
		result = f"{result[: item.column]}{item.token}{result[item.column :]}"
	return result.rstrip()


def chords_over_lyrics_to_chordpro(text: str) -> ConversionResult:
	"""Converts chords-above-lyrics to ChordPro; lines already in ChordPro pass through unchanged.

	- "Tom: G" lines are removed and returned as the detected key;
	- "[Intro]", "[Refrão]"... become {comment: ...}; "[Intro] G D" also keeps the chords;
	- tablature lines ("E|--3--|") are removed;
	- a chord line followed by a lyrics line is merged into it, keeping the chord columns.
	"""
	lines = re.sub(r"\r\n?", "\n", text).replace("\t", "    ").split("\n")
	output: list[str] = []
	detected_key: str | None = None

	index = 0
	while index < len(lines):
		line = lines[index]
		index += 1

		key_match = KEY_LINE_PATTERN.match(line)
		if key_match:
			key = parse_key(key_match.group(1))
			if key:
				detected_key = detected_key or key
				continue

		if TAB_LINE_PATTERN.match(line):
			continue

		label = LABEL_LINE_PATTERN.match(line)
		if label and not is_chord_token(label.group(1).strip()):
			output.append(f"{{comment: {label.group(1).strip()}}}")
			if not label.group(2).strip():
				continue
			line = label.group(2)

		placed = None if "[" in line else chord_line(line)
		if not placed:
			output.append(line)
			continue
		if index < len(lines) and is_lyrics_line(lines[index]):
			output.append(merge_chords(placed, lines[index]))
			index += 1
		else:
			output.append(chords_only(placed))

	return ConversionResult("\n".join(output), detected_key)
