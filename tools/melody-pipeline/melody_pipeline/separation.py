"""Vocal separation with Demucs (htdemucs, two stems)."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path


def separate_vocals(audio_path: Path, work_dir: Path, model: str = "htdemucs") -> Path:
    """Runs Demucs as a subprocess and returns the path of the separated vocals (WAV)."""
    command = [
        sys.executable,
        "-m",
        "demucs",
        "--two-stems",
        "vocals",
        "-n",
        model,
        "-o",
        str(work_dir),
        str(audio_path),
    ]
    completed = subprocess.run(command, check=False)
    if completed.returncode != 0:
        raise RuntimeError(f"O Demucs falhou (código {completed.returncode}). Veja a saída acima.")
    vocals = work_dir / model / audio_path.stem / "vocals.wav"
    if not vocals.is_file():
        raise RuntimeError(f"O Demucs terminou, mas não gerou {vocals}.")
    return vocals
