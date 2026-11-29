from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.security import create_store_token, hash_password, verify_password
from employees.models import Employee
from tenants.models import DEFAULT_MODULE_HOTKEYS, ModuleHotkey, Tenant
from tenants.schemas import (
    BranchSessionOut,
    EmployeeSessionOut,
    ModuleAccessUpdate,
    StoreCodeLookupOut,
    StoreLoginRequest,
    StoreLoginResponse,
    StoreSessionOut,
    TenantCreate,
    TenantOut,
    TenantUpdate,
)
from tenants.session import StoreSession, effective_modules
from tenants.store_code import allocate_store_code, ensure_tenant_store_code, normalize_store_code


def _branch_session(branch) -> BranchSessionOut:
    return BranchSessionOut(
        id=branch.id,
        code=branch.code,
        name=branch.name,
        city=branch.city,
        is_main=branch.is_main,
        is_active=branch.is_active,
    )


class TenantService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_tenants(self) -> list[Tenant]:
        return list(self.db.scalars(select(Tenant).order_by(Tenant.id.desc())).all())

    def get_tenant(self, tenant_id: int) -> Tenant:
        tenant = self.db.get(Tenant, tenant_id)
        if not tenant:
            raise HTTPException(status_code=404, detail="Do‘kon topilmadi")
        return tenant

    def create_tenant(self, payload: TenantCreate) -> Tenant:
        phone = payload.phone.strip()
        exists = self.db.scalar(select(Tenant).where(Tenant.phone == phone))
        if exists:
            raise HTTPException(status_code=400, detail="Bu telefon band")

        tenant = Tenant(
            name=payload.name.strip(),
            phone=phone,
            city=payload.city.strip(),
            address=(payload.address.strip() if payload.address else None),
            status=payload.status,
            password_hash=hash_password(payload.password),
            modules=sorted(set(payload.modules)),
            store_code=allocate_store_code(self.db),
        )
        self.db.add(tenant)
        self.db.commit()
        self.db.refresh(tenant)
        from branches.service import BranchService

        BranchService(self.db).ensure_main_branch(tenant)
        return tenant

    def get_by_store_code(self, code: str) -> StoreCodeLookupOut:
        normalized = normalize_store_code(code)
        if not normalized:
            raise HTTPException(status_code=404, detail="Do‘kon topilmadi")
        tenant = self.db.scalar(select(Tenant).where(Tenant.store_code == normalized))
        if not tenant:
            raise HTTPException(status_code=404, detail="Do‘kon topilmadi")
        if tenant.status == "inactive":
            raise HTTPException(status_code=403, detail="Do‘kon nofaol")
        code_out = ensure_tenant_store_code(self.db, tenant)
        return StoreCodeLookupOut(
            id=tenant.id,
            store_code=code_out,
            name=tenant.name,
            status=tenant.status,
            phone=tenant.phone,
            city=tenant.city,
        )

    def update_tenant(self, tenant_id: int, payload: TenantUpdate) -> Tenant:
        tenant = self.get_tenant(tenant_id)
        data = payload.model_dump(exclude_unset=True)

        if "name" in data and data["name"] is not None:
            tenant.name = data["name"].strip()
        if "phone" in data and data["phone"] is not None:
            phone = data["phone"].strip()
            conflict = self.db.scalar(
                select(Tenant).where(Tenant.phone == phone, Tenant.id != tenant_id)
            )
            if conflict:
                raise HTTPException(status_code=400, detail="Bu telefon band")
            tenant.phone = phone
        if "city" in data and data["city"] is not None:
            tenant.city = data["city"].strip()
        if "address" in data:
            addr = data["address"]
            tenant.address = addr.strip() if isinstance(addr, str) and addr.strip() else None
        if "status" in data and data["status"] is not None:
            tenant.status = data["status"]
        if "password" in data and data["password"]:
            tenant.password_hash = hash_password(data["password"])
        if "modules" in data and data["modules"] is not None:
            tenant.modules = sorted(set(data["modules"]))

        self.db.commit()
        self.db.refresh(tenant)
        return tenant

    def delete_tenant(self, tenant_id: int) -> None:
        tenant = self.get_tenant(tenant_id)
        self.db.delete(tenant)
        self.db.commit()

    def get_modules(self, tenant_id: int) -> dict:
        tenant = self.get_tenant(tenant_id)
        return {"tenant_id": tenant.id, "modules": tenant.modules or []}

    def set_modules(self, tenant_id: int, payload: ModuleAccessUpdate) -> dict:
        tenant = self.get_tenant(tenant_id)
        tenant.modules = sorted(set(payload.modules))
        self.db.commit()
        self.db.refresh(tenant)
        return {"tenant_id": tenant.id, "modules": tenant.modules}

    def get_module_hotkeys(self) -> dict[str, str]:
        res = dict(DEFAULT_MODULE_HOTKEYS)
        try:
            rows = list(self.db.scalars(select(ModuleHotkey)).all())
            for r in rows:
                if r.hotkey:
                    res[r.module_id] = r.hotkey
                else:
                    res.pop(r.module_id, None)
        except Exception:
            pass
        return res

    def set_module_hotkeys(self, hotkeys: dict[str, str]) -> dict[str, str]:
        for mod_id, key in hotkeys.items():
            mod_id = str(mod_id).strip()
            key = str(key).strip()
            row = self.db.scalar(select(ModuleHotkey).where(ModuleHotkey.module_id == mod_id))
            if not row:
                row = ModuleHotkey(module_id=mod_id, hotkey=key)
                self.db.add(row)
            else:
                row.hotkey = key
        self.db.commit()
        return self.get_module_hotkeys()

    def _branch_context(
        self,
        tenant: Tenant,
        modules: list[str],
        requested_branch_id: int | None = None,
    ) -> tuple[bool, BranchSessionOut | None, list[BranchSessionOut]]:
        from branches.service import BranchService

        enabled, active, branches = BranchService(self.db).resolve_active(
            tenant, modules, requested_branch_id
        )
        return (
            enabled,
            _branch_session(active),
            [_branch_session(b) for b in branches],
        )

    def _session_response(
        self,
        *,
        token: str,
        tenant: Tenant,
        actor: str,
        employee: Employee | None,
        role: str,
    ) -> StoreLoginResponse:
        ensure_tenant_store_code(self.db, tenant)
        modules = effective_modules(tenant, employee)
        enabled, active, branches = self._branch_context(tenant, modules)
        return StoreLoginResponse(
            access_token=token,
            role=role,
            actor=actor,
            tenant=TenantOut.model_validate(tenant),
            employee=EmployeeSessionOut.model_validate(employee) if employee else None,
            modules=modules,
            module_hotkeys=self.get_module_hotkeys(),
            multi_branch_enabled=enabled,
            branches=branches,
            active_branch=active,
        )

    def build_session_out(
        self,
        session: StoreSession,
        *,
        requested_branch_id: int | None = None,
    ) -> StoreSessionOut:
        ensure_tenant_store_code(self.db, session.tenant)
        enabled, active, branches = self._branch_context(
            session.tenant, session.modules, requested_branch_id
        )
        return StoreSessionOut(
            actor=session.actor,
            tenant=TenantOut.model_validate(session.tenant),
            employee=(
                EmployeeSessionOut.model_validate(session.employee)
                if session.employee
                else None
            ),
            modules=session.modules,
            module_hotkeys=self.get_module_hotkeys(),
            multi_branch_enabled=enabled,
            branches=branches,
            active_branch=active,
        )

    def login(self, payload: StoreLoginRequest) -> StoreLoginResponse:
        phone = payload.phone.strip()
        phones = {phone}
        if phone.startswith("+"):
            phones.add(phone[1:])
        else:
            phones.add(f"+{phone}")

        # 1) Xodim login (rol + modul ruxsatlari)
        employees = list(
            self.db.scalars(select(Employee).where(Employee.phone.in_(phones))).all()
        )
        matched: list[tuple[Employee, Tenant]] = []
        for emp in employees:
            if not emp.is_active:
                continue
            if not verify_password(payload.password, emp.password_hash):
                continue
            tenant = self.db.get(Tenant, emp.tenant_id)
            if not tenant or tenant.status == "inactive":
                continue
            matched.append((emp, tenant))

        if len(matched) > 1:
            raise HTTPException(
                status_code=400,
                detail="Bu telefon bir nechta do‘konda topildi. Admin bilan bog‘laning.",
            )
        if len(matched) == 1:
            emp, tenant = matched[0]
            token = create_store_token(
                tenant_id=tenant.id,
                phone=emp.phone,
                actor="employee",
                employee_id=emp.id,
                role_code=emp.role_code,
            )
            return self._session_response(
                token=token,
                tenant=tenant,
                actor="employee",
                employee=emp,
                role="employee",
            )

        # 2) Do‘kon egasi login (to‘liq modullar)
        tenant = self.db.scalar(select(Tenant).where(Tenant.phone.in_(phones)))
        if not tenant or not verify_password(payload.password, tenant.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Telefon yoki parol xato",
            )
        if tenant.status == "inactive":
            raise HTTPException(status_code=403, detail="Do‘kon nofaol")

        token = create_store_token(
            tenant_id=tenant.id,
            phone=tenant.phone,
            actor="owner",
        )
        return self._session_response(
            token=token,
            tenant=tenant,
            actor="owner",
            employee=None,
            role="store",
        )
