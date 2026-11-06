import httpx
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from core.config import settings
from core.security import decode_token

bearer = HTTPBearer(auto_error=False)


def require_admin(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token talab qilinadi")

    try:
        payload = decode_token(credentials.credentials)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token yaroqsiz") from None

    # Store token emas — platform admin
    if payload.get("panel") == "store":
        raise HTTPException(status_code=403, detail="Faqat admin paneli")

    authorization = request.headers.get("Authorization") or f"Bearer {credentials.credentials}"
    url = f"{settings.auth_service_url.rstrip('/')}/me"
    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.get(url, headers={"Authorization": authorization})
    except httpx.ConnectError as exc:
        raise HTTPException(status_code=502, detail="Auth service ishlamayapti") from exc

    if response.status_code >= 400:
        raise HTTPException(status_code=401, detail="Admin token yaroqsiz")

    return response.json()


def require_catalog_reader(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict:
    """Admin yoki Store — faqat o‘qish (mahsulot qidiruv / get)."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token talab qilinadi")

    try:
        payload = decode_token(credentials.credentials)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token yaroqsiz") from None

    if payload.get("panel") == "store":
        return {"panel": "store", "sub": payload.get("sub")}

    return require_admin(request, credentials)
