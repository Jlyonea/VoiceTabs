"""Helpers for local songs (web/src/demo/local), mirroring web/src/demo/localSong.ts."""

from __future__ import annotations

import re
from pathlib import Path

from melody_pipeline.chords_over_lyrics import chords_over_lyrics_to_chordpro, parse_key

METADATA_PATTERN = re.compile(r"^\s*\{\s*([A-Za-z_]+)\s*:\s*(.*?)\s*\}\s*$")
SHEET_SUFFIX = ".chordpro"
MELODY_SUFFIX = ".melody.json"


def melody_path_for(sheet: Path) -> Path:
	"""louca-de-saudade.chordpro -> louca-de-saudade.melody.json (the name the site looks for)."""
	name = sheet.name[: -len(SHEET_SUFFIX)] if sheet.name.endswith(SHEET_SUFFIX) else sheet.stem
	return sheet.with_name(name + MELODY_SUFFIX)


def read_metadata(source: str) -> dict[str, str]:
	metadata: dict[str, str] = {}
	for line in re.split(r"\r\n?|\n", source):
		match = METADATA_PATTERN.match(line)
		if match and match.group(2):
			metadata.setdefault(match.group(1).lower(), match.group(2))
	return metadata


def local_song_problems(file_source: str) -> list[str]:
	"""What keeps the site from showing the song (it ignores the song until these are fixed)."""
	result = chords_over_lyrics_to_chordpro(file_source)
	metadata = read_metadata(result.source)
	problems: list[str] = []
	if not (metadata.get("title") or metadata.get("t")) or not metadata.get("artist"):
		problems.append("preencha {title: ...} e {artist: ...}")
	key_text = metadata.get("key")
	if not ((key_text and parse_key(key_text)) or result.detected_key):
		problems.append(f'preencha {{key: ...}} com o tom original (ex.: G, Bb, F#m); valor atual: "{key_text or ""}"')
	return problems
