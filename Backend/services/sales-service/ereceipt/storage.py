"""Chek logotiplari — lokal fayl."""

from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile

SERVICE_ROOT = Path(__file__).resolve().parents[1]
MEDIA_ROOT = SERVICE_ROOT / "media"
ERECEIPT_DIR = MEDIA_ROOT / "ereceipt"

MAX_BYTES = 3 * 1024 * 1024
ALLOWED = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}


def media_url(relative_path: str) -> str:
    return f"/media/{relative_path.replace(chr(92), '/')}"


def absolute_path(relative_path: str) -> Path:
    return MEDIA_ROOT / relative_path


def save_logo(tenant_id: int, upload: UploadFile) -> str:
    content_type = (upload.content_type or "").lower().strip()
    ext = ALLOWED.get(content_type)
    if not ext:
        name = (upload.filename or "").lower()
        if name.endswith((".jpg", ".jpeg")):
            ext = ".jpg"
        elif name.endswith(".png"):
            ext = ".png"
        elif name.endswith(".webp"):
            ext = ".webp"
        elif name.endswith(".gif"):
            ext = ".gif"
        else:
            raise HTTPException(status_code=400, detail="Faqat JPEG, PNG, WEBP yoki GIF")

    data = upload.file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Bo‘sh fayl")
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="Rasm 3 MB dan oshmasin")

    folder = ERECEIPT_DIR / str(tenant_id)
    folder.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = folder / filename
    dest.write_bytes(data)
    return f"ereceipt/{tenant_id}/{filename}"


def delete_file(relative_path: str | None) -> None:
    if not relative_path:
        return
    path = absolute_path(relative_path)
    try:
        if path.is_file():
            path.unlink()
    except OSError:
        pass
