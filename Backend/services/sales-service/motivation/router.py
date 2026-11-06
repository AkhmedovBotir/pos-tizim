from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from core.database import get_db
from motivation.deps import StoreActor, get_motivation_actor
from motivation.schemas import (
    MotivationLeaderboardOut,
    MotivationMeOut,
    MotivationSettingsOut,
    MotivationSettingsUpdate,
    SortBy,
)
from motivation.service import MotivationService

router = APIRouter(prefix="/motivation", tags=["motivation"])


@router.get("/settings", response_model=MotivationSettingsOut)
def get_settings(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_motivation_actor),
) -> MotivationSettingsOut:
    return MotivationService(db).get_settings(actor.tenant_id)


@router.put("/settings", response_model=MotivationSettingsOut)
def update_settings(
    payload: MotivationSettingsUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_motivation_actor),
) -> MotivationSettingsOut:
    return MotivationService(db).update_settings(actor, payload)


@router.get("/leaderboard", response_model=MotivationLeaderboardOut)
def leaderboard(
    date_from: date = Query(...),
    date_to: date = Query(...),
    sort_by: SortBy = Query("points"),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_motivation_actor),
) -> MotivationLeaderboardOut:
    return MotivationService(db).leaderboard(actor, date_from, date_to, sort_by=sort_by)


@router.get("/me", response_model=MotivationMeOut)
def my_stats(
    date_from: date = Query(...),
    date_to: date = Query(...),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_motivation_actor),
) -> MotivationMeOut:
    return MotivationService(db).me(actor, date_from, date_to)
