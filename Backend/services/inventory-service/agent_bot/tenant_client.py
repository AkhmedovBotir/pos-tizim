from __future__ import annotations

import httpx

from core.config import settings


def lookup_store_by_code(code: str) -> dict | None:
    url = (
        f"{settings.tenant_service_url.rstrip('/')}"
        f"/internal/tenants/by-store-code/{code.strip()}"
    )
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(url, headers={"X-Internal-Key": settings.internal_api_key})
    except Exception:
        return None
    if resp.status_code >= 400:
        return None
    data = resp.json()
    return data if isinstance(data, dict) else None
