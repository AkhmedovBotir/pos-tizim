"""Sales microservice — smena + savdo/kassa.

  python run.py sales
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from core.config import settings
from core.database import init_db
from audit.router import router as audit_router
from credit.router import router as credit_router
from devices.router import router as devices_router
from ereceipt.router import router as ereceipt_router
from ereceipt.storage import MEDIA_ROOT
from finance.router import router as finance_router
from loyalty.router import router as loyalty_router
from payroll.router import router as payroll_router
from motivation.router import router as motivation_router
from market.router import public_router as market_public_router
from market.router import router as market_router
from reports.router import router as reports_router
from reservations.router import router as reservations_router
from returns.router import router as returns_router
from sales.router import router as sales_router
from shifts.router import router as shifts_router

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
    MEDIA_ROOT.mkdir(parents=True, exist_ok=True)


@app.get("/health", tags=["health"])
def health() -> dict:
    return {"status": "ok", "service": "sales"}


app.include_router(shifts_router)
app.include_router(sales_router)
app.include_router(returns_router)
app.include_router(credit_router)
app.include_router(loyalty_router)
app.include_router(reservations_router)
app.include_router(market_router)
app.include_router(market_public_router)
app.include_router(ereceipt_router)
app.include_router(reports_router)
app.include_router(finance_router)
app.include_router(payroll_router)
app.include_router(motivation_router)
app.include_router(devices_router)
app.include_router(audit_router)

# StaticFiles papka mavjud bo‘lishini talab qiladi (startup dan oldin)
MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(MEDIA_ROOT)), name="media")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8005, reload=True)
