import tempfile
from pathlib import Path

import pytest

from melody_pipeline.alignment import LineTiming
from melody_pipeline.chordpro import parse_content_lines
from melody_pipeline.cli import first_sung_line_ms, format_ms, parse_args, read_sheet_file
from melody_pipeline.local_song import local_song_problems, melody_path_for


def test_local_mode_fills_the_sheet_and_output_and_skips_upload():
	args = parse_args(["--local", "web/src/demo/local/louca-de-saudade.chordpro", "--audio", "musica.mp3"])
	assert args.sheet == Path("web/src/demo/local/louca-de-saudade.chordpro")
	assert args.out == Path("web/src/demo/local/louca-de-saudade.melody.json")
	assert args.no_upload is True
	assert args.song_id == 0


def test_local_mode_keeps_an_explicit_output():
	args = parse_args(["--local", "x.chordpro", "--audio", "a.mp3", "--out", "outro.json"])
	assert args.out == Path("outro.json")


def test_requires_a_song_id_or_a_local_song():
	with pytest.raises(SystemExit):
		parse_args(["--audio", "a.mp3"])
	with pytest.raises(SystemExit):
		parse_args(["--local", "x.chordpro", "--song-id", "3", "--audio", "a.mp3"])
	assert parse_args(["--song-id", "3", "--audio", "a.mp3"]).local is None


def test_melody_file_name_matches_the_sheet():
	assert melody_path_for(Path("local/minha-musica.chordpro")) == Path("local/minha-musica.melody.json")
	assert melody_path_for(Path("local/minha-musica.txt")) == Path("local/minha-musica.melody.json")


def test_reads_sheet_files_like_the_site():
	with tempfile.TemporaryDirectory() as folder:
		path = Path(folder) / "song.chordpro"
		path.write_text("\ufeff{title: X}\nTom: G\n[Refrão]\nG      D\nPrimeira linha\n", encoding="utf-8")
		lines = parse_content_lines(read_sheet_file(path))
	assert [(line.lyrics, line.chords) for line in lines] == [("Primeira linha", ["G", "D"])]


def test_reports_what_keeps_a_local_song_hidden():
	assert local_song_problems("{title: X}\n{artist: Y}\n{key: G}\n[G]Letra") == []
	assert local_song_problems("{title: X}\n{artist: Y}\n{key: PREENCHER}\nTom: Bb\nBb\nLetra") == []
	problems = local_song_problems("{title: X}\n{key: PREENCHER}\n[G]Letra")
	assert len(problems) == 2
	assert "PREENCHER" in problems[1]


def test_first_sung_line_ignores_chord_only_lines():
	lines = parse_content_lines("[G]  [D]\n[G]Letra um\n[C]Letra dois")
	timings = [LineTiming(0, 1_000, [1_000, 2_000]), LineTiming(1, 12_500, [12_500]), LineTiming(2, 15_000, [15_000])]
	assert first_sung_line_ms(lines, timings) == 12_500
	assert first_sung_line_ms(lines, []) is None


def test_formats_milliseconds_as_minutes_and_seconds():
	assert format_ms(12_500) == "0:12.5"
	assert format_ms(75_040) == "1:15.0"
	assert format_ms(59_960) == "1:00.0"
