from fastapi import APIRouter, Depends, Header, Query, status
from sqlalchemy.orm import Session

from branches.schemas import BranchCreate, BranchOut, BranchUpdate, HqSummaryOut
from branches.service import BranchService, MODULE_ID
from core.database import get_db
from tenants.deps import get_store_session
from tenants.session import StoreSession

router = APIRouter(prefix="/branches", tags=["branches"])


def _require_module(session: StoreSession) -> None:
    if MODULE_ID not in session.modules:
        from fastapi import HTTPException

        raise HTTPException(
            status_code=403,
            detail="«Multi-filial va markaziy boshqaruv» (11) moduli kerak",
        )


@router.get("", response_model=list[BranchOut])
def list_branches(
    active_only: bool = Query(False),
    session: StoreSession = Depends(get_store_session),
    db: Session = Depends(get_db),
) -> list[BranchOut]:
    """Modul yopiq bo‘lsa ham asosiy filial qaytadi (readonly)."""
    svc = BranchService(db)
    svc.ensure_main_branch(session.tenant)
    if not svc.multi_branch_enabled(session.modules):
        main = svc.ensure_main_branch(session.tenant)
        return [svc._to_out(main)]
    rows = svc.list_branches(session.tenant.id, active_only=active_only)
    return [svc._to_out(r) for r in rows]


@router.get("/hq", response_model=HqSummaryOut)
def hq_summary(
    session: StoreSession = Depends(get_store_session),
    db: Session = Depends(get_db),
) -> HqSummaryOut:
    return BranchService(db).hq_summary(session.tenant, session.modules)


@router.post("", response_model=BranchOut, status_code=status.HTTP_201_CREATED)
def create_branch(
    payload: BranchCreate,
    session: StoreSession = Depends(get_store_session),
    db: Session = Depends(get_db),
) -> BranchOut:
    _require_module(session)
    return BranchService(db).create_branch(session.tenant, session.modules, payload)


@router.put("/{branch_id}", response_model=BranchOut)
def update_branch(
    branch_id: int,
    payload: BranchUpdate,
    session: StoreSession = Depends(get_store_session),
    db: Session = Depends(get_db),
) -> BranchOut:
    _require_module(session)
    return BranchService(db).update_branch(
        session.tenant, session.modules, branch_id, payload
    )


@router.post("/{branch_id}/set-main", response_model=BranchOut)
def set_main_branch(
    branch_id: int,
    session: StoreSession = Depends(get_store_session),
    db: Session = Depends(get_db),
) -> BranchOut:
    _require_module(session)
    return BranchService(db).set_main(session.tenant, session.modules, branch_id)


@router.get("/resolve", response_model=BranchOut)
def resolve_branch(
    session: StoreSession = Depends(get_store_session),
    db: Session = Depends(get_db),
    x_branch_id: str | None = Header(default=None, alias="X-Branch-Id"),
) -> BranchOut:
    requested: int | None = None
    if x_branch_id and x_branch_id.strip().isdigit():
        requested = int(x_branch_id.strip())
    _enabled, active, _ = BranchService(db).resolve_active(
        session.tenant, session.modules, requested
    )
    return BranchService(db)._to_out(active)
