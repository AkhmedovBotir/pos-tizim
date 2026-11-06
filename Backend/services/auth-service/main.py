"""Auth microservice entrypoint.

Ishga tushirish:
  cd services/auth-service
  python -m uvicorn main:app --reload --host 0.0.0.0 --port 8001
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from admins.router import router as admins_router
from auth.router import router as auth_router
from core.config import settings
from core.database import SessionLocal, init_db
from roles.router import router as roles_router
from roles.service import RoleService

app = FastAPI(title=settings.app_name, version=settings.app_version)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    db = SessionLocal()
    try:
        RoleService(db).seed_defaults()
    finally:
        db.close()


@app.get("/health", tags=["health"])
def health() -> dict:
    return {"status": "ok", "service": "auth"}


app.include_router(auth_router)
app.include_router(admins_router)
app.include_router(roles_router)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
