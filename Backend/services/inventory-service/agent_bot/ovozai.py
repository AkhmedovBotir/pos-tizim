"""OvozAI transcription client."""

from __future__ import annotations

import httpx

OVOZAI_URL = "https://api.ovozai.uz/v1/audio/transcriptions"


def transcribe_audio(
    api_key: str,
    *,
    content: bytes,
    filename: str = "voice.ogg",
    content_type: str = "audio/ogg",
) -> str:
    key = (api_key or "").strip()
    if not key:
        raise RuntimeError("OvozAI API key yo‘q")
    if not content:
        raise RuntimeError("Audio bo‘sh")
    headers = {"Authorization": f"Bearer {key}"}
    files = {"file": (filename, content, content_type)}
    with httpx.Client(timeout=60.0) as client:
        resp = client.post(OVOZAI_URL, headers=headers, files=files)
    if resp.status_code >= 400:
        detail = resp.text[:300]
        raise RuntimeError(f"OvozAI xatosi ({resp.status_code}): {detail}")
    data = resp.json()
    if isinstance(data, dict):
        for k in ("text", "transcript", "result"):
            val = data.get(k)
            if isinstance(val, str) and val.strip():
                return val.strip()
            if isinstance(val, dict) and isinstance(val.get("text"), str):
                return str(val["text"]).strip()
    if isinstance(data, str) and data.strip():
        return data.strip()
    raise RuntimeError("OvozAI javobida matn yo‘q")
