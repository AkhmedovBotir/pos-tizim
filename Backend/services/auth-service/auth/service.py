from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from admins.models import Admin
from admins.schemas import AdminOut
from auth.schemas import LoginRequest, TokenResponse
from core.security import create_access_token, verify_password


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def login(self, payload: LoginRequest) -> TokenResponse:
        admin = self.db.scalar(select(Admin).where(Admin.username == payload.username.strip()))
        if not admin or not verify_password(payload.password, admin.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Login yoki parol xato",
            )

        token = create_access_token(admin_id=admin.id, username=admin.username)
        return TokenResponse(access_token=token, admin=AdminOut.model_validate(admin))
