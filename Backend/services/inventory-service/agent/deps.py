from dataclasses import dataclass

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from core.security import decode_token
from stock.deps import StoreActor, get_store_actor

bearer = HTTPBearer(auto_error=False)


@dataclass
class PlatformAdmin:
    admin_id: int
    username: str


def require_platform_admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> PlatformAdmin:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token talab qilinadi")
    try:
        payload = decode_token(credentials.credentials)
        role = payload.get("role")
        panel = payload.get("panel")
        if role != "platform_admin" and panel != "admin":
            raise ValueError("Not admin")
        admin_id = int(payload.get("sub", "0"))
        if admin_id <= 0:
            raise ValueError("Bad sub")
        username = str(payload.get("username") or "")
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin token yaroqsiz",
        ) from None
    return PlatformAdmin(admin_id=admin_id, username=username)


def get_inventory_actor(
    actor: StoreActor = Depends(get_store_actor),
) -> StoreActor:
    return actor
