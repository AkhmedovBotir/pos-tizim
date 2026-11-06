"""Mahsulot rasmlari — lokal fayl saqlash."""

from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile

SERVICE_ROOT = Path(__file__).resolve().parents[1]
MEDIA_ROOT = SERVICE_ROOT / "media"
PRODUCTS_DIR = MEDIA_ROOT / "products"

MAX_IMAGES = 5
MAX_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_CONTENT = {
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


def save_product_image(product_id: int, upload: UploadFile) -> str:
    content_type = (upload.content_type or "").lower().strip()
    ext = ALLOWED_CONTENT.get(content_type)
    if not ext:
        # filename fallback
        name = (upload.filename or "").lower()
        if name.endswith(".jpg") or name.endswith(".jpeg"):
            ext = ".jpg"
        elif name.endswith(".png"):
            ext = ".png"
        elif name.endswith(".webp"):
            ext = ".webp"
        elif name.endswith(".gif"):
            ext = ".gif"
        else:
            raise HTTPException(
                status_code=400,
                detail="Faqat JPEG, PNG, WEBP yoki GIF ruxsat etiladi",
            )

    data = upload.file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Bo‘sh fayl")
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="Rasm 5 MB dan oshmasin")

    folder = PRODUCTS_DIR / str(product_id)
    folder.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = folder / filename
    dest.write_bytes(data)

    relative = f"products/{product_id}/{filename}"
    return relative


def delete_file(relative_path: str) -> None:
    path = absolute_path(relative_path)
    try:
        if path.is_file():
            path.unlink()
    except OSError:
        pass


def delete_product_folder(product_id: int) -> None:
    folder = PRODUCTS_DIR / str(product_id)
    if not folder.is_dir():
        return
    for child in folder.iterdir():
        try:
            if child.is_file():
                child.unlink()
        except OSError:
            pass
    try:
        folder.rmdir()
    except OSError:
        pass
