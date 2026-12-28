"""Note transcription of the vocals with Basic Pitch."""

from __future__ import annotations

from pathlib import Path

from melody_pipeline.notes import RawNote

# Same frequency window as the browser pitch detector (web/src/audio/pitchAnalysis.ts).
MIN_FREQUENCY_HZ = 65.0
MAX_FREQUENCY_HZ = 1100.0


def transcribe_vocals(vocals_path: Path) -> list[RawNote]:
    # Imported here so the pure modules and their tests do not need TensorFlow/ONNX installed.
    from basic_pitch.inference import predict

    _, _, note_events = predict(
        str(vocals_path),
        minimum_frequency=MIN_FREQUENCY_HZ,
        maximum_frequency=MAX_FREQUENCY_HZ,
        melodia_trick=True,
    )
    # Each event is (start_s, end_s, midi_pitch, amplitude, pitch_bends).
    return [
        RawNote(start_ms=float(start) * 1000, end_ms=float(end) * 1000, midi=int(pitch), amplitude=float(amplitude))
        for start, end, pitch, amplitude, *_ in note_events
    ]
