from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from returns.deps import StoreActor, get_returns_actor
from returns.schemas import ReturnCreate, ReturnOut
from returns.service import ReturnService

router = APIRouter(prefix="/returns", tags=["returns"])


@router.get("", response_model=list[ReturnOut])
def list_returns(
    limit: int = Query(50, ge=1, le=100),
    sale_id: int | None = Query(None),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_returns_actor),
) -> list[ReturnOut]:
    return ReturnService(db).list_returns(actor.tenant_id, limit=limit, sale_id=sale_id)


@router.post("", response_model=ReturnOut, status_code=status.HTTP_201_CREATED)
def create_return(
    payload: ReturnCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_returns_actor),
) -> ReturnOut:
    return ReturnService(db).create_return(actor, payload)


@router.get("/{return_id}", response_model=ReturnOut)
def get_return(
    return_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_returns_actor),
) -> ReturnOut:
    return ReturnService(db).get_return(actor.tenant_id, return_id)
