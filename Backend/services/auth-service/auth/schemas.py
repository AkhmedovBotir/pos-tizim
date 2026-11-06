from pydantic import BaseModel

from admins.schemas import AdminOut


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str = "platform_admin"
    panel: str = "admin"
    admin: AdminOut
