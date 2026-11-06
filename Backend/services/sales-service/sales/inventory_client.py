import httpx
from fastapi import HTTPException

from core.config import settings


def _auth_headers(authorization: str, branch_id: int | None = None) -> dict[str, str]:
    headers = {"Authorization": authorization}
    if branch_id:
        headers["X-Branch-Id"] = str(branch_id)
    return headers


def consume_stock(
    authorization: str,
    lines: list[dict],
    reason: str = "sale",
    *,
    branch_id: int | None = None,
) -> dict:
    url = f"{settings.inventory_service_url.rstrip('/')}/stock/consume"
    try:
        with httpx.Client(timeout=30.0) as client:
            response = client.post(
                url,
                headers=_auth_headers(authorization, branch_id),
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


def restore_stock(
    authorization: str,
    lines: list[dict],
    reason: str = "return",
    *,
    branch_id: int | None = None,
) -> dict:
    url = f"{settings.inventory_service_url.rstrip('/')}/stock/restore"
    try:
        with httpx.Client(timeout=30.0) as client:
            response = client.post(
                url,
                headers=_auth_headers(authorization, branch_id),
                json={"lines": lines, "reason": reason},
            )
    except httpx.ConnectError as exc:
        raise HTTPException(status_code=502, detail="Inventory service ishlamayapti") from exc

    if response.status_code >= 400:
        detail = "Omborga qaytarishda xato"
        try:
            body = response.json()
            if isinstance(body.get("detail"), str):
                detail = body["detail"]
        except Exception:
            pass
        raise HTTPException(status_code=response.status_code, detail=detail)
    return response.json()
