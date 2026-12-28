from melody_pipeline.notes import MelodyNote, RawNote, clean_monophonic, melody_range


def note(start, end, midi, amplitude=0.5):
    return RawNote(start_ms=start, end_ms=end, midi=midi, amplitude=amplitude)


def as_tuples(notes):
    return [(item.start_ms, item.duration_ms, item.midi) for item in notes]


def test_drops_short_notes_and_notes_outside_the_voice():
    notes = [note(0, 50, 60), note(100, 400, 62), note(500, 900, 20), note(1000, 1400, 110)]
    assert as_tuples(clean_monophonic(notes)) == [(100, 300, 62)]


def test_louder_note_wins_the_overlap():
    notes = [note(0, 500, 60, amplitude=0.3), note(400, 900, 64, amplitude=0.8)]
    assert as_tuples(clean_monophonic(notes)) == [(0, 400, 60), (400, 500, 64)]


def test_quieter_note_starts_after_the_current_one():
    notes = [note(0, 500, 60, amplitude=0.8), note(400, 900, 67, amplitude=0.3)]
    assert as_tuples(clean_monophonic(notes)) == [(0, 500, 60), (500, 400, 67)]


def test_quieter_note_inside_another_is_removed():
    notes = [note(0, 1000, 60, amplitude=0.8), note(200, 600, 72, amplitude=0.2)]
    assert as_tuples(clean_monophonic(notes)) == [(0, 1000, 60)]


def test_held_note_resumes_after_a_louder_note():
    notes = [note(0, 1000, 60, amplitude=0.4), note(300, 500, 67, amplitude=0.9)]
    assert as_tuples(clean_monophonic(notes)) == [(0, 300, 60), (300, 200, 67), (500, 500, 60)]


def test_merges_repeated_pitch_with_small_gap():
    notes = [note(0, 300, 62), note(330, 600, 62), note(700, 900, 62)]
    assert as_tuples(clean_monophonic(notes)) == [(0, 600, 62), (700, 200, 62)]


def test_result_is_ordered_and_without_overlaps():
    notes = [
        note(0, 800, 60, 0.5),
        note(100, 300, 64, 0.9),
        note(150, 1200, 67, 0.6),
        note(250, 700, 72, 0.7),
        note(900, 1100, 62, 0.95),
    ]
    result = clean_monophonic(notes)
    for previous, current in zip(result, result[1:]):
        assert current.start_ms >= previous.start_ms + previous.duration_ms
    assert all(item.duration_ms >= 80 for item in result)


def test_json_shape_matches_the_web_app():
    assert MelodyNote(10, 200, 60).to_json() == {"startMs": 10, "durationMs": 200, "midi": 60}


def test_melody_range():
    assert melody_range([MelodyNote(0, 100, 64), MelodyNote(100, 100, 57)]) == (57, 64)
    assert melody_range([]) is None
