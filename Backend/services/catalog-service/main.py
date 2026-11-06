"""Catalog microservice — kategoriyalar / mahsulotlar.

  python run.py catalog
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from categories.router import router as categories_router
from core.config import settings
from core.database import init_db
from products.router import router as products_router
from products.storage import MEDIA_ROOT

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
    Path(MEDIA_ROOT).mkdir(parents=True, exist_ok=True)


@app.get("/health", tags=["health"])
def health() -> dict:
    return {"status": "ok", "service": "catalog"}


app.include_router(categories_router)
app.include_router(products_router)
MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(MEDIA_ROOT)), name="media")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8003, reload=True)
