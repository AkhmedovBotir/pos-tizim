import httpx
from fastapi import HTTPException

from core.config import settings


def _headers() -> dict[str, str]:
    return {"X-Internal-Key": settings.internal_api_key}


def list_market_stock(tenant_id: int, *, q: str | None = None) -> list[dict]:
    url = f"{settings.inventory_service_url.rstrip('/')}/internal/stock"
    params: dict = {"tenant_id": tenant_id, "page": 1, "page_size": 200}
    if q:
        params["q"] = q
    try:
        with httpx.Client(timeout=30.0) as client:
            response = client.get(url, params=params, headers=_headers())
    except httpx.ConnectError as exc:
        raise HTTPException(status_code=502, detail="Inventory service ishlamayapti") from exc

    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="Omor mahsulotlari olinmadi")
    body = response.json()
    return list(body.get("items") or [])


def consume_market_stock(tenant_id: int, lines: list[dict], reason: str) -> dict:
    url = f"{settings.inventory_service_url.rstrip('/')}/internal/stock/consume"
    try:
        with httpx.Client(timeout=30.0) as client:
            response = client.post(
                url,
                params={"tenant_id": tenant_id},
                headers=_headers(),
                json={"lines": lines, "reason": reason},
            )
    except httpx.ConnectError as exc:
        raise HTTPException(status_code=502, detail="Inventory service ishlamayapti") from exc

    if response.status_code >= 400:
        detail = "Omordan ayirishda xato"
        try:
            body = response.json()
            if isinstance(body.get("detail"), str):
                detail = body["detail"]
        except Exception:
            pass
        raise HTTPException(status_code=response.status_code, detail=detail)
    return response.json()
