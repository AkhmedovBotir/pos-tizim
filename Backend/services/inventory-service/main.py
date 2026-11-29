"""Inventory microservice — ombor (qoldiq, kirim, tuzatish, Agent bot).

  python run.py inventory
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from agent.router import drafts_router, settings_router
from agent_bot.polling import start_agent_polling
from core.config import settings
from core.database import init_db
from stock.internal_router import router as internal_stock_router
from stock.router import receipts_router, router as stock_router
from suppliers.router import router as suppliers_router
from supply.router import router as supply_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    start_agent_polling()
    yield


app = FastAPI(title=settings.app_name, version=settings.app_version, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["health"])
def health() -> dict:
    return {"status": "ok", "service": "inventory"}


app.include_router(stock_router)
app.include_router(receipts_router)
app.include_router(suppliers_router)
app.include_router(supply_router)
app.include_router(internal_stock_router)
app.include_router(settings_router)
app.include_router(drafts_router)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8004, reload=True)