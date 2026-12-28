import pytest

from melody_pipeline.alignment import CHORD_LINE_MS, AlignmentError, Word, align_lines
from melody_pipeline.chordpro import parse_content_lines
from melody_pipeline.notes import MelodyNote
from melody_pipeline.result import build_result

SHEET = """{sov: Intro}
[C]  [G]
{eov}
[C]Do re [F]mi
[G]Fa sol
[Am]  [F]
[C]La si do
"""


def words(*items):
    return [Word(text, start, end) for text, start, end in items]


def test_times_lines_and_chords_from_recognized_words():
    lines = parse_content_lines(SHEET)
    heard = words(
        ("Dó", 1000, 1400),
        ("ré", 1400, 1800),
        ("mi", 1800, 2600),
        ("fá", 3000, 3400),
        ("sol", 3400, 4000),
        ("lá", 6000, 6400),
        ("si", 6400, 6800),
        ("dó", 6800, 7600),
    )
    result = align_lines(lines, heard)
    assert result.matched_ratio == 1
    timings = {timing.line_index: timing for timing in result.timings}
    assert timings[1].start_ms == 1000 and timings[1].chord_times == [1000, 1800]
    assert timings[2].start_ms == 3000 and timings[2].chord_times == [3000]
    assert timings[4].start_ms == 6000 and timings[4].chord_times == [6000]
    # Intro before the first word and chord-only line between "sol" (ends at 4000) and "la" (6000).
    assert timings[0].start_ms == 0 and timings[0].chord_times == [0, 500]
    assert timings[3].start_ms == 4000 and timings[3].chord_times == [4000, 5000]


def test_interpolates_words_that_were_not_recognized():
    lines = parse_content_lines("[C]um dois [G]tres quatro")
    heard = words(("um", 0, 500), ("xxx", 500, 1000), ("quatro", 1500, 2000))
    result = align_lines(lines, heard)
    assert result.matched_ratio == 0.5
    (timing,) = result.timings
    assert timing.start_ms == 0
    assert 500 <= timing.chord_times[1] <= 1500


def test_chord_lines_after_the_last_lyrics_use_a_default_length():
    lines = parse_content_lines("Fim\n[C]  [G]\n[F]")
    result = align_lines(lines, words(("fim", 1000, 1500)))
    starts = [timing.start_ms for timing in result.timings]
    assert starts == [1000, 1500, 1500 + CHORD_LINE_MS]


def test_times_never_go_backwards():
    lines = parse_content_lines("a b\nc d\ne f")
    heard = words(("a", 0, 100), ("b", 100, 200), ("e", 300, 400), ("c", 500, 600), ("d", 600, 700), ("f", 800, 900))
    starts = [timing.start_ms for timing in align_lines(lines, heard).timings]
    assert starts == sorted(starts)


def test_fails_without_any_recognized_word():
    lines = parse_content_lines("Do re mi")
    with pytest.raises(AlignmentError):
        align_lines(lines, words(("outra", 0, 100)))


def test_fails_without_lyrics():
    with pytest.raises(AlignmentError):
        align_lines(parse_content_lines("[C] [G]"), words(("do", 0, 100)))


def test_result_uses_the_web_app_field_names():
    lines = parse_content_lines("[C]Do re")
    alignment = align_lines(lines, words(("do", 0, 300), ("re", 300, 600)))
    result = build_result(7, "voz.mp3", [MelodyNote(0, 300, 60), MelodyNote(300, 300, 62)], alignment.timings)
    assert result == {
        "songId": 7,
        "source": "voz.mp3",
        "rangeLow": 60,
        "rangeHigh": 62,
        "notes": [
            {"startMs": 0, "durationMs": 300, "midi": 60},
            {"startMs": 300, "durationMs": 300, "midi": 62},
        ],
        "timings": [{"lineIndex": 0, "startMs": 0, "chordTimes": [0]}],
    }


def test_result_requires_notes():
    with pytest.raises(ValueError):
        build_result(1, "voz.mp3", [], [])
