from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from agent.deps import PlatformAdmin, get_inventory_actor, require_platform_admin
from agent.draft_service import AgentDraftService
from agent.schemas import (
    AgentDraftOut,
    AgentDraftPageOut,
    AgentDraftUpdate,
    PlatformAgentSettingsOut,
    PlatformAgentSettingsUpdate,
    PlatformAgentVerifyOut,
)
from agent.settings_service import AgentSettingsService
from agent_bot.catalog_search import match_products
from core.database import get_db
from stock.deps import StoreActor

settings_router = APIRouter(prefix="/platform-agent-settings", tags=["platform-agent"])
drafts_router = APIRouter(prefix="/agent-drafts", tags=["agent-drafts"])


@settings_router.get("", response_model=PlatformAgentSettingsOut)
def get_platform_agent_settings(
    db: Session = Depends(get_db),
    _: PlatformAdmin = Depends(require_platform_admin),
) -> PlatformAgentSettingsOut:
    return AgentSettingsService(db).get_out()


@settings_router.put("", response_model=PlatformAgentSettingsOut)
def put_platform_agent_settings(
    payload: PlatformAgentSettingsUpdate,
    db: Session = Depends(get_db),
    _: PlatformAdmin = Depends(require_platform_admin),
) -> PlatformAgentSettingsOut:
    return AgentSettingsService(db).update(payload)


@settings_router.post("/verify", response_model=PlatformAgentVerifyOut)
def verify_platform_agent_bot(
    db: Session = Depends(get_db),
    _: PlatformAdmin = Depends(require_platform_admin),
) -> PlatformAgentVerifyOut:
    return AgentSettingsService(db).verify_bot()


@drafts_router.get("/match-product")
def match_agent_product(
    q: str = Query(..., min_length=1, max_length=255),
    limit: int = Query(8, ge=1, le=20),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_inventory_actor),
) -> dict:
    """Ovoz/matn nomini katalog/omborga yaqinlashtirish (panel Bog‘lash)."""
    items = match_products(
        q,
        limit=limit,
        db=db,
        tenant_id=actor.tenant_id,
        branch_id=getattr(actor, "branch_id", 0) or 0,
    )
    return {
        "items": [
            {
                "id": it.get("id"),
                "name": it.get("name") or it.get("product_name"),
                "barcode": it.get("barcode") or it.get("product_barcode"),
                "match_score": it.get("match_score"),
            }
            for it in items
        ]
    }


@drafts_router.get("", response_model=AgentDraftPageOut)
def list_agent_drafts(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    status_filter: str | None = Query(None, alias="status"),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_inventory_actor),
) -> AgentDraftPageOut:
    st = (status_filter or "").strip().lower()
    if st in ("", "all", "*"):
        st = None
    return AgentDraftService(db).list_drafts(
        actor, page=page, page_size=page_size, status=st
    )


@drafts_router.get("/{draft_id}", response_model=AgentDraftOut)
def get_agent_draft(
    draft_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_inventory_actor),
) -> AgentDraftOut:
    return AgentDraftService(db).get(actor, draft_id)


@drafts_router.patch("/{draft_id}", response_model=AgentDraftOut)
def patch_agent_draft(
    draft_id: int,
    payload: AgentDraftUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_inventory_actor),
) -> AgentDraftOut:
    return AgentDraftService(db).update(actor, draft_id, payload)


@drafts_router.post("/{draft_id}/approve", response_model=AgentDraftOut)
def approve_agent_draft(
    draft_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_inventory_actor),
) -> AgentDraftOut:
    return AgentDraftService(db).approve(actor, draft_id)


@drafts_router.post("/{draft_id}/reject", response_model=AgentDraftOut)
def reject_agent_draft(
    draft_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_inventory_actor),
) -> AgentDraftOut:
    return AgentDraftService(db).reject(actor, draft_id)
