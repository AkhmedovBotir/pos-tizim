from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from admins.deps import get_current_admin
from admins.models import Admin
from admins.schemas import AdminOut
from auth.schemas import LoginRequest, TokenResponse
from auth.service import AuthService
from core.database import get_db

router = APIRouter(tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    return AuthService(db).login(payload)


@router.get("/me", response_model=AdminOut)
def me(current: Admin = Depends(get_current_admin)) -> Admin:
    return current
