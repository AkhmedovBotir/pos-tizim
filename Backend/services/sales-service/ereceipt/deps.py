from dataclasses import dataclass

import httpx
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from core.config import settings
from core.security import decode_token

bearer = HTTPBearer(auto_error=False)

MODULE_ID = "15"


@dataclass
class StoreActor:
    tenant_id: int
    actor: str
    employee_id: int | None
    name: str
    phone: str
    modules: list[str]
    authorization: str
    tenant_name: str = ""
    tenant_city: str = ""
    tenant_address: str = ""
    tenant_phone: str = ""
    branch_id: int = 0
    branch_name: str = ""


def get_ereceipt_actor(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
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
    headers = {"Authorization": authorization}
    branch_header = request.headers.get("X-Branch-Id")
    if branch_header:
        headers["X-Branch-Id"] = branch_header

    url = f"{settings.tenant_service_url.rstrip('/')}/tenants/me"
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

    session = response.json()
    modules = list(session.get("modules") or [])
    if MODULE_ID not in modules:
        raise HTTPException(
            status_code=403,
            detail="«Elektron chek va xabarnoma» (15) moduli kerak",
        )

    tenant = session.get("tenant") or {}
    actor = session.get("actor") or "owner"
    employee = session.get("employee")
    if actor == "employee" and employee:
        name = str(employee.get("name") or payload.get("phone") or "Xodim")
        employee_id = int(employee["id"])
        phone = str(employee.get("phone") or "")
    else:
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
        tenant_name=str(tenant.get("name") or ""),
        tenant_city=str(tenant.get("city") or ""),
        tenant_address=str(tenant.get("address") or ""),
        tenant_phone=str(tenant.get("phone") or ""),
        branch_id=branch_id,
        branch_name=str(active.get("name") or ""),
    )
