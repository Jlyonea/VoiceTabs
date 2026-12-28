"""Minimal Supabase REST client used by the pipeline (service role, admin machine only)."""

from __future__ import annotations

import os
from typing import Any

import requests

TIMEOUT_SECONDS = 30


class SupabaseError(RuntimeError):
    pass


class SupabaseClient:
    def __init__(self, url: str, service_role_key: str) -> None:
        self._base = url.rstrip("/") + "/rest/v1"
        self._headers = {
            "apikey": service_role_key,
            "Authorization": f"Bearer {service_role_key}",
            "Content-Type": "application/json",
        }

    @classmethod
    def from_env(cls) -> "SupabaseClient":
        url = os.environ.get("SUPABASE_URL", "").strip()
        key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        if not url or not key:
            raise SupabaseError("Defina as variáveis de ambiente SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.")
        return cls(url, key)

    def _request(self, method: str, path: str, *, prefer: str | None = None, **kwargs: Any) -> requests.Response:
        headers = dict(self._headers)
        if prefer:
            headers["Prefer"] = prefer
        response = requests.request(method, f"{self._base}/{path}", headers=headers, timeout=TIMEOUT_SECONDS, **kwargs)
        if not response.ok:
            raise SupabaseError(f"{method} {path} falhou ({response.status_code}): {response.text}")
        return response

    def get_chord_sheet(self, song_id: int) -> str:
        rows = self._request("GET", "chord_sheets", params={"song_id": f"eq.{song_id}", "select": "content"}).json()
        if not rows:
            raise SupabaseError(f"A música {song_id} não tem cifra cadastrada.")
        return rows[0]["content"]

    def save_melody(self, song_id: int, result: dict[str, Any]) -> None:
        self._request(
            "POST",
            "song_melodies",
            params={"on_conflict": "song_id"},
            prefer="resolution=merge-duplicates,return=minimal",
            json={
                "song_id": song_id,
                "notes": result["notes"],
                "range_low": result["rangeLow"],
                "range_high": result["rangeHigh"],
                "source": result["source"],
            },
        )

    def replace_line_timings(self, song_id: int, timings: list[dict[str, Any]]) -> None:
        # Not atomic: if the insert fails the song is left without timings; just run the pipeline again.
        self._request("DELETE", "song_line_timings", params={"song_id": f"eq.{song_id}"}, prefer="return=minimal")
        if not timings:
            return
        self._request(
            "POST",
            "song_line_timings",
            prefer="return=minimal",
            json=[
                {
                    "song_id": song_id,
                    "line_index": timing["lineIndex"],
                    "start_ms": timing["startMs"],
                    "chord_times": timing["chordTimes"],
                }
                for timing in timings
            ],
        )
