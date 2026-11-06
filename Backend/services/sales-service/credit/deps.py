from dataclasses import dataclass

import httpx
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from core.config import settings
from core.security import decode_token

bearer = HTTPBearer(auto_error=False)

MODULE_ID = "02"


@dataclass
class StoreActor:
    tenant_id: int
    actor: str
    employee_id: int | None
    name: str
    phone: str
    modules: list[str]
    authorization: str
    branch_id: int = 0
    branch_is_main: bool = True
    multi_branch_enabled: bool = False


def _fetch_session(authorization: str, *, branch_id_header: str | None = None) -> dict:
    url = f"{settings.tenant_service_url.rstrip('/')}/tenants/me"
    headers = {"Authorization": authorization}
    if branch_id_header:
        headers["X-Branch-Id"] = branch_id_header
    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.get(url, headers=headers)
    except httpx.ConnectError as exc:
        raise HTTPException(status_code=502, detail="Tenant service ishlamayapti") from exc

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

    active = session.get("active_branch") or {}
    try:
        branch_id = int(active.get("id") or 0)
    except (TypeError, ValueError):
        branch_id = 0
    return StoreActor(
        tenant_id=tenant_id,
        actor=actor,
        employee_id=employee_id,
        name=name,
        phone=phone,
        modules=modules,
        authorization=authorization,
        branch_id=branch_id,
        branch_is_main=bool(active.get("is_main", True)),
        multi_branch_enabled=bool(session.get("multi_branch_enabled")),
    )


def get_credit_actor(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> StoreActor:
    return _build_actor(
        request,
        credentials,
        required_modules=[MODULE_ID],
        deny_detail="«Qarz daftari va Nasiya» moduli uchun ruxsat yo‘q",
    )


def get_credit_or_sales_actor(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> StoreActor:
    """Mijoz qidiruv — kassa, qarz yoki sodiqlik."""
    return _build_actor(
        request,
        credentials,
        required_modules=["01", "02", "08", "26"],
        deny_detail="Savdo, Nasiya, Sodiqlik yoki Bron moduli uchun ruxsat yo‘q",
    )


def get_credit_or_loyalty_actor(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> StoreActor:
    """Mijoz tafsiloti — qarz yoki sodiqlik."""
    return _build_actor(
        request,
        credentials,
        required_modules=["02", "08"],
        deny_detail="Nasiya yoki Sodiqlik moduli uchun ruxsat yo‘q",
    )
