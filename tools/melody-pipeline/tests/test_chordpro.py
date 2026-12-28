import json
from pathlib import Path

from melody_pipeline.chordpro import fold_text, normalize_words, parse_content_lines

FIXTURE = Path(__file__).resolve().parents[3] / "docs" / "fixtures" / "chordpro-lines.json"


def test_matches_the_shared_fixture():
    fixture = json.loads(FIXTURE.read_text(encoding="utf-8"))
    lines = parse_content_lines(fixture["source"])
    actual = [
        {"index": line.index, "kind": line.kind, "lyrics": line.lyrics, "chords": line.chords} for line in lines
    ]
    assert actual == fixture["lines"]


def test_accepts_windows_line_endings():
    lines = parse_content_lines("[C]Um\r\n\r\n[G]Dois\r\n")
    assert [line.lyrics for line in lines] == ["Um", "Dois"]


def test_folds_accents_and_case():
    assert fold_text("Coração ÁGUA") == "coracao agua"
    assert normalize_words("Pé-de-moleque, d'água!") == ["pe", "de", "moleque", "d", "agua"]


def test_finds_the_word_under_each_chord():
    (line,) = parse_content_lines("[C]Do do [F]sol, can[G]tar [Am]")
    assert line.words == ["do", "do", "sol", "cantar"]
    # The chord in the middle of "cantar" belongs to that word; the last one comes after every word.
    assert line.chord_word_positions() == [0, 2, 3, 4]


def test_chord_only_line_has_no_words():
    (line,) = parse_content_lines("  [Am]   [D/F#]")
    assert line.kind == "chords"
    assert line.words == []
    assert line.chords == ["Am", "D/F#"]
