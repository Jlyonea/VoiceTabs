"""Word timestamps of the vocals with faster-whisper."""

from __future__ import annotations

from pathlib import Path

from melody_pipeline.alignment import Word


def recognize_words(vocals_path: Path, language: str, model_size: str) -> list[Word]:
    # Imported here so the pure modules and their tests do not need the model installed.
    from faster_whisper import WhisperModel

    model = WhisperModel(model_size, device="auto", compute_type="default")
    segments, _ = model.transcribe(str(vocals_path), language=language, word_timestamps=True, vad_filter=True)
    words: list[Word] = []
    for segment in segments:
        for word in segment.words or []:
            words.append(Word(word.word.strip(), round(word.start * 1000), round(word.end * 1000)))
    return words
