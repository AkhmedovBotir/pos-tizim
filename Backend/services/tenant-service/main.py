"""Tenant microservice — do‘konlar CRUD.

  python run.py tenant
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.config import settings
from core.database import init_db
from branches.router import router as branches_router
from employees.router import router as employees_router
from tenants.internal_router import router as tenants_internal_router
from tenants.router import router as tenants_router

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


@app.get("/health", tags=["health"])
def health() -> dict:
    return {"status": "ok", "service": "tenant"}


app.include_router(tenants_router)
app.include_router(tenants_internal_router)
app.include_router(employees_router)
app.include_router(branches_router)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
