from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from core.database import get_db
from market.deps import StoreActor, get_market_actor
from market.schemas import (
    MarketOrderCreate,
    MarketOrderOut,
    MarketPublicOut,
    MarketSettingsOut,
    MarketSettingsUpdate,
    MarketTemplateInfo,
)
from market.service import MarketService

router = APIRouter(prefix="/market", tags=["market"])
public_router = APIRouter(prefix="/market/public", tags=["market-public"])


@router.get("/templates", response_model=list[MarketTemplateInfo])
def list_templates(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_market_actor),
) -> list[MarketTemplateInfo]:
    _ = actor
    return MarketService(db).templates()


@router.get("/settings", response_model=MarketSettingsOut)
def get_settings(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_market_actor),
) -> MarketSettingsOut:
    return MarketService(db).settings_out(actor)


@router.put("/settings", response_model=MarketSettingsOut)
def update_settings(
    payload: MarketSettingsUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_market_actor),
) -> MarketSettingsOut:
    return MarketService(db).update_settings(actor, payload)


@router.post("/suggest-slug", response_model=MarketSettingsOut)
def suggest_slug(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_market_actor),
) -> MarketSettingsOut:
    """Do‘kon nomidan yangi unique slug yaratib saqlaydi (mavjudini almashtiradi)."""
    return MarketService(db).ensure_slug_from_name(actor, force=True)


@router.get("/slug-check")
def slug_check(
    slug: str = Query(...),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_market_actor),
) -> dict:
    return MarketService(db).check_slug(slug, actor.tenant_id)


@public_router.get("/{slug}", response_model=MarketPublicOut)
def public_market(
    slug: str,
    q: str | None = Query(None),
    db: Session = Depends(get_db),
) -> MarketPublicOut:
    return MarketService(db).public_store(slug, q=q)


@public_router.post("/{slug}/orders", response_model=MarketOrderOut)
def public_order(
    slug: str,
    payload: MarketOrderCreate,
    db: Session = Depends(get_db),
) -> MarketOrderOut:
    return MarketService(db).place_order(slug, payload)
