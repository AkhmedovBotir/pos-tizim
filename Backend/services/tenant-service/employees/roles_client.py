"""Auth-service dan faol rollarni olish."""

from __future__ import annotations

import os

import httpx
from fastapi import HTTPException

AUTH_SERVICE_URL = os.getenv("AUTH_SERVICE_URL", "http://127.0.0.1:8001")


def fetch_active_roles(authorization: str | None) -> list[dict]:
    if not authorization:
        raise HTTPException(status_code=401, detail="Token talab qilinadi")

    url = f"{AUTH_SERVICE_URL.rstrip('/')}/roles/active"
    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.get(url, headers={"Authorization": authorization})
    except httpx.ConnectError as exc:
        raise HTTPException(
            status_code=502,
            detail="Auth service (rollar) ishlamayapti",
        ) from exc

    if response.status_code >= 400:
        detail = response.json().get("detail") if response.headers.get("content-type", "").startswith("application/json") else None
        raise HTTPException(
            status_code=response.status_code,
            detail=detail if isinstance(detail, str) else "Rollarni yuklab bo‘lmadi",
        )
    return list(response.json())


def resolve_role(role_id: int, authorization: str | None) -> dict:
    roles = fetch_active_roles(authorization)
    for role in roles:
        if int(role.get("id", 0)) == role_id:
            return role
    raise HTTPException(status_code=400, detail="Rol topilmadi yoki nofaol")
