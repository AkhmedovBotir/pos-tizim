from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from core.config import settings
from core.database import get_db
from tenants.schemas import StoreCodeLookupOut
from tenants.service import TenantService

router = APIRouter(prefix="/internal/tenants", tags=["internal-tenants"])


def _check_key(x_internal_key: str | None = Header(default=None, alias="X-Internal-Key")) -> None:
    if not x_internal_key or x_internal_key != settings.internal_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Internal key yaroqsiz",
        )


@router.get("/by-store-code/{code}", response_model=StoreCodeLookupOut)
def by_store_code(
    code: str,
    db: Session = Depends(get_db),
    _: None = Depends(_check_key),
) -> StoreCodeLookupOut:
    return TenantService(db).get_by_store_code(code)
