from dataclasses import dataclass

import httpx
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from core.config import settings
from core.security import decode_token

bearer = HTTPBearer(auto_error=False)

MODULE_ID = "05"


@dataclass
class StoreActor:
    tenant_id: int
    actor: str  # owner | employee
    employee_id: int | None
    name: str
    phone: str
    modules: list[str]
    authorization: str
    branch_id: int = 0
    branch_is_main: bool = True
    multi_branch_enabled: bool = False


def _fetch_session(authorization: str, *, branch_id_header: str | None) -> dict:
    url = f"{settings.tenant_service_url.rstrip('/')}/tenants/me"
    headers = {"Authorization": authorization}
    if branch_id_header:
        headers["X-Branch-Id"] = branch_id_header
    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.get(url, headers=headers)
    except httpx.ConnectError as exc:
        raise HTTPException(
            status_code=502,
            detail="Tenant service ishlamayapti",
        ) from exc

    if response.status_code >= 400:
        detail = "Sessiya yaroqsiz"
        try:
            body = response.json()
            if isinstance(body.get("detail"), str):
                detail = body["detail"]
        except Exception:
            pass
        raise HTTPException(status_code=response.status_code, detail=detail)
    return response.json()


def _branch_from_session(session: dict) -> tuple[int, bool, bool]:
    enabled = bool(session.get("multi_branch_enabled"))
    active = session.get("active_branch") or {}
    try:
        branch_id = int(active.get("id") or 0)
    except (TypeError, ValueError):
        branch_id = 0
    return branch_id, bool(active.get("is_main", True)), enabled


def _build_actor(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None,
    *,
    required_modules: list[str],
    deny_detail: str,
) -> StoreActor:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token talab qilinadi")

    try:
        payload = decode_token(credentials.credentials)
        if payload.get("panel") != "store":
            raise ValueError("Not store")
        tenant_id = int(payload.get("sub", "0"))
    except (ValueError, TypeError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token yaroqsiz") from None

    authorization = request.headers.get("Authorization") or f"Bearer {credentials.credentials}"
    branch_header = request.headers.get("X-Branch-Id")
    session = _fetch_session(authorization, branch_id_header=branch_header)
    modules = list(session.get("modules") or [])

    if not any(m in modules for m in required_modules):
        raise HTTPException(status_code=403, detail=deny_detail)

    actor = session.get("actor") or "owner"
    employee = session.get("employee")
    if actor == "employee" and employee:
        name = str(employee.get("name") or payload.get("phone") or "Xodim")
        employee_id = int(employee["id"])
        phone = str(employee.get("phone") or "")
    else:
        tenant = session.get("tenant") or {}
        name = str(tenant.get("name") or "Do‘kon egasi")
        employee_id = None
        phone = str(tenant.get("phone") or payload.get("phone") or "")
        actor = "owner"

    branch_id, branch_is_main, multi_branch = _branch_from_session(session)

    return StoreActor(
        tenant_id=tenant_id,
        actor=actor,
        employee_id=employee_id,
        name=name,
        phone=phone,
        modules=modules,
        authorization=authorization,
        branch_id=branch_id,
        branch_is_main=branch_is_main,
        multi_branch_enabled=multi_branch,
    )


def get_store_actor(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> StoreActor:
    """Smena ochish/yopish — faqat 05."""
    return _build_actor(
        request,
        credentials,
        required_modules=[MODULE_ID],
        deny_detail="«Smena boshqaruvi» moduli uchun ruxsat yo‘q",
    )


def get_shift_reader(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> StoreActor:
    """Joriy smenani o‘qish — kassa (01) yoki smena (05)."""
    return _build_actor(
        request,
        credentials,
        required_modules=["01", "05"],
        deny_detail="Smena yoki Savdo moduli uchun ruxsat yo‘q",
    )
