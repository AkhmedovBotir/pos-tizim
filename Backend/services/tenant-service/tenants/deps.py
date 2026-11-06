from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from core.database import get_db
from core.security import decode_token
from employees.models import Employee
from tenants.models import Tenant
from tenants.session import StoreSession, effective_modules

bearer = HTTPBearer(auto_error=False)


def get_store_session(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> StoreSession:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token talab qilinadi")

    try:
        payload = decode_token(credentials.credentials)
        if payload.get("panel") != "store":
            raise ValueError("Not store token")
        tenant_id = int(payload.get("sub", "0"))
    except (ValueError, TypeError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token yaroqsiz") from None

    tenant = db.get(Tenant, tenant_id)
    if not tenant:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Do‘kon topilmadi")
    if tenant.status == "inactive":
        raise HTTPException(status_code=403, detail="Do‘kon nofaol")

    actor = payload.get("actor") or ("employee" if payload.get("employee_id") else "owner")
    employee: Employee | None = None

    if actor == "employee":
        try:
            employee_id = int(payload.get("employee_id", "0"))
        except (ValueError, TypeError):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token yaroqsiz") from None

        employee = db.get(Employee, employee_id)
        if (
            not employee
            or employee.tenant_id != tenant.id
            or not employee.is_active
        ):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Xodim topilmadi yoki nofaol",
            )

    return StoreSession(
        tenant=tenant,
        actor=actor if actor in {"owner", "employee"} else "owner",
        employee=employee,
        modules=effective_modules(tenant, employee),
    )


def get_current_store(session: StoreSession = Depends(get_store_session)) -> Tenant:
    return session.tenant
