from datetime import datetime, timedelta, timezone
import os

import bcrypt
from jose import JWTError, jwt

JWT_SECRET = os.getenv("JWT_SECRET", "change-me-in-production")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    if not password_hash:
        return False
    return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))


def create_store_token(
    *,
    tenant_id: int,
    phone: str,
    actor: str = "owner",
    employee_id: int | None = None,
    role_code: str | None = None,
) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRE_MINUTES)
    payload: dict = {
        "sub": str(tenant_id),
        "phone": phone,
        "actor": actor,
        "role": "store" if actor == "owner" else "employee",
        "panel": "store",
        "exp": expire,
    }
    if employee_id is not None:
        payload["employee_id"] = employee_id
    if role_code:
        payload["role_code"] = role_code
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except JWTError as exc:
        raise ValueError("Invalid token") from exc
