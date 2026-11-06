import re

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from branches.models import Branch
from branches.schemas import BranchCreate, BranchOut, BranchUpdate, HqSummaryOut
from tenants.models import Tenant

MODULE_ID = "11"


def _slug_code(name: str) -> str:
    text = (name or "").strip().lower()
    out: list[str] = []
    for ch in text:
        if "a" <= ch <= "z" or "0" <= ch <= "9":
            out.append(ch)
        elif ch in (" ", "-", "_"):
            out.append("-")
        else:
            out.append("-")
    code = re.sub(r"-+", "-", "".join(out)).strip("-")
    return (code[:28] or "filial")


class BranchService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _to_out(self, row: Branch) -> BranchOut:
        return BranchOut.model_validate(row)

    def multi_branch_enabled(self, modules: list[str]) -> bool:
        return MODULE_ID in (modules or [])

    def ensure_main_branch(self, tenant: Tenant) -> Branch:
        main = self.db.scalar(
            select(Branch).where(Branch.tenant_id == tenant.id, Branch.is_main.is_(True))
        )
        if main:
            return main

        any_row = self.db.scalar(
            select(Branch).where(Branch.tenant_id == tenant.id).order_by(Branch.id.asc())
        )
        if any_row:
            any_row.is_main = True
            any_row.is_active = True
            self.db.commit()
            self.db.refresh(any_row)
            return any_row

        row = Branch(
            tenant_id=tenant.id,
            code="main",
            name=tenant.name or "Asosiy filial",
            city=tenant.city,
            address=tenant.address,
            phone=tenant.phone,
            is_main=True,
            is_active=True,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return row

    def list_branches(self, tenant_id: int, *, active_only: bool = False) -> list[Branch]:
        q = select(Branch).where(Branch.tenant_id == tenant_id)
        if active_only:
            q = q.where(Branch.is_active.is_(True))
        return list(self.db.scalars(q.order_by(Branch.is_main.desc(), Branch.id.asc())).all())

    def get_branch(self, tenant_id: int, branch_id: int) -> Branch:
        row = self.db.scalar(
            select(Branch).where(Branch.id == branch_id, Branch.tenant_id == tenant_id)
        )
        if not row:
            raise HTTPException(status_code=404, detail="Filial topilmadi")
        return row

    def resolve_active(
        self,
        tenant: Tenant,
        modules: list[str],
        requested_branch_id: int | None,
    ) -> tuple[bool, Branch, list[Branch]]:
        """
        Modul 11 yopiq → faqat asosiy filial (header e’tiborsiz).
        Ochiq → X-Branch-Id yoki asosiy.
        """
        enabled = self.multi_branch_enabled(modules)
        main = self.ensure_main_branch(tenant)
        branches = self.list_branches(tenant.id, active_only=True)

        if not enabled:
            return False, main, [main]

        if requested_branch_id is not None:
            for b in branches:
                if b.id == requested_branch_id and b.is_active:
                    return True, b, branches
            raise HTTPException(
                status_code=400,
                detail="Tanlangan filial topilmadi yoki nofaol",
            )
        return True, main, branches

    def _unique_code(self, tenant_id: int, base: str, *, exclude_id: int | None = None) -> str:
        code = _slug_code(base)[:28]
        candidate = code
        n = 2
        while True:
            q = select(Branch).where(Branch.tenant_id == tenant_id, Branch.code == candidate)
            if exclude_id is not None:
                q = q.where(Branch.id != exclude_id)
            if self.db.scalar(q) is None:
                return candidate
            suffix = f"-{n}"
            candidate = f"{code[: 32 - len(suffix)]}{suffix}"
            n += 1
            if n > 999:
                return f"f-{tenant_id}-{n}"

    def create_branch(
        self, tenant: Tenant, modules: list[str], payload: BranchCreate
    ) -> BranchOut:
        if not self.multi_branch_enabled(modules):
            raise HTTPException(
                status_code=403,
                detail="«Multi-filial» moduli yopiq. Admin panelda 11-modulni oching.",
            )
        self.ensure_main_branch(tenant)
        name = payload.name.strip()
        code = (payload.code or "").strip().lower() or _slug_code(name)
        code = self._unique_code(tenant.id, code)
        row = Branch(
            tenant_id=tenant.id,
            code=code,
            name=name,
            city=(payload.city or "").strip() or tenant.city,
            address=(payload.address or "").strip() or None,
            phone=(payload.phone or "").strip() or None,
            is_main=False,
            is_active=True,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def update_branch(
        self,
        tenant: Tenant,
        modules: list[str],
        branch_id: int,
        payload: BranchUpdate,
    ) -> BranchOut:
        if not self.multi_branch_enabled(modules):
            raise HTTPException(
                status_code=403,
                detail="«Multi-filial» moduli yopiq",
            )
        row = self.get_branch(tenant.id, branch_id)
        data = payload.model_dump(exclude_unset=True)
        if "name" in data and data["name"] is not None:
            row.name = data["name"].strip()
        if "code" in data and data["code"] is not None:
            code = data["code"].strip().lower()
            if not code:
                raise HTTPException(status_code=400, detail="Kod bo‘sh bo‘lmasin")
            row.code = self._unique_code(tenant.id, code, exclude_id=row.id)
        if "city" in data:
            city = data["city"]
            row.city = city.strip() if isinstance(city, str) and city.strip() else None
        if "address" in data:
            addr = data["address"]
            row.address = addr.strip() if isinstance(addr, str) and addr.strip() else None
        if "phone" in data:
            phone = data["phone"]
            row.phone = phone.strip() if isinstance(phone, str) and phone.strip() else None
        if "is_active" in data and data["is_active"] is not None:
            if row.is_main and not data["is_active"]:
                raise HTTPException(
                    status_code=400,
                    detail="Asosiy filialni o‘chirib bo‘lmaydi",
                )
            row.is_active = bool(data["is_active"])
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def set_main(self, tenant: Tenant, modules: list[str], branch_id: int) -> BranchOut:
        if not self.multi_branch_enabled(modules):
            raise HTTPException(status_code=403, detail="«Multi-filial» moduli yopiq")
        row = self.get_branch(tenant.id, branch_id)
        if not row.is_active:
            raise HTTPException(status_code=400, detail="Nofaol filial asosiy bo‘lolmaydi")
        others = self.list_branches(tenant.id)
        for b in others:
            b.is_main = b.id == row.id
        self.db.commit()
        self.db.refresh(row)
        return self._to_out(row)

    def hq_summary(self, tenant: Tenant, modules: list[str]) -> HqSummaryOut:
        enabled = self.multi_branch_enabled(modules)
        self.ensure_main_branch(tenant)
        branches = [self._to_out(b) for b in self.list_branches(tenant.id)]
        if not enabled:
            return HqSummaryOut(
                multi_branch_enabled=False,
                branches=branches[:1],
                message=(
                    "Multi-filial moduli yopiq — tizim bitta do‘kon (asosiy filial) "
                    "rejimiida ishlaydi. Qo‘shimcha filiallar uchun Admin panelda "
                    "11-modulni oching."
                ),
            )
        return HqSummaryOut(
            multi_branch_enabled=True,
            branches=branches,
            message=(
                "Markaziy boshqaruv ochiq. Yuqoridagi tanlov orqali filialga o‘ting; "
                "ombor, smena va savdo shu filialga bog‘lanadi."
            ),
        )
