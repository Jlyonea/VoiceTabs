import json
from pathlib import Path

from melody_pipeline.chordpro import parse_content_lines
from melody_pipeline.chords_over_lyrics import chords_over_lyrics_to_chordpro, is_chord_token, parse_key

FIXTURE = Path(__file__).resolve().parents[3] / "docs" / "fixtures" / "chords-over-lyrics.json"


def test_matches_the_shared_fixture():
	fixture = json.loads(FIXTURE.read_text(encoding="utf-8"))
	for case in fixture["cases"]:
		result = chords_over_lyrics_to_chordpro(case["input"])
		assert (result.source, result.detected_key) == (case["source"], case["detectedKey"]), case["name"]


def test_accepts_common_chord_symbols():
	for chord in ["C", "Am", "F#m7(b5)", "G7/B", "D/F#", "C6/9", "E7+", "A4", "C7M", "Dsus4", "Bº", "Ebmaj7", "Gadd9"]:
		assert is_chord_token(chord), chord


def test_rejects_lyrics_words():
	for word in ["Agora", "Eu", "Do", "Amor", "Fé", "Bem", "Cada", "Dia"]:
		assert not is_chord_token(word), word


def test_spells_keys_like_the_site():
	assert [parse_key(text) for text in ["A#", "gbm", "F#m", "Db", "H", "Gm7"]] == ["Bb", "F#m", "F#m", "Db", None, None]


def test_produces_a_sheet_the_parser_reads():
	result = chords_over_lyrics_to_chordpro("C          G\nPrimeira linha\nAm\nSegunda")
	lines = parse_content_lines(result.source)
	assert [line.lyrics for line in lines] == ["Primeira linha", "Segunda"]
	assert [line.chords for line in lines] == [["C", "G"], ["Am"]]
