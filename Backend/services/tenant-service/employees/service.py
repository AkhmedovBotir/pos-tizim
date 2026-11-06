from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.security import hash_password
from employees.models import Employee
from employees.roles_client import resolve_role
from employees.schemas import EmployeeCreate, EmployeeUpdate


class EmployeeService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_employees(self, tenant_id: int) -> list[Employee]:
        return list(
            self.db.scalars(
                select(Employee)
                .where(Employee.tenant_id == tenant_id)
                .order_by(Employee.id.desc())
            ).all()
        )

    def get_employee(self, tenant_id: int, employee_id: int) -> Employee:
        employee = self.db.scalar(
            select(Employee).where(
                Employee.id == employee_id,
                Employee.tenant_id == tenant_id,
            )
        )
        if not employee:
            raise HTTPException(status_code=404, detail="Xodim topilmadi")
        return employee

    def _ensure_unique_phone(self, tenant_id: int, phone: str, exclude_id: int | None = None) -> str:
        normalized = phone.strip()
        query = select(Employee).where(
            Employee.tenant_id == tenant_id,
            Employee.phone == normalized,
        )
        if exclude_id is not None:
            query = query.where(Employee.id != exclude_id)
        if self.db.scalar(query):
            raise HTTPException(status_code=400, detail="Bu telefon band")
        return normalized

    def _filter_modules(self, requested: list[str] | None, tenant_modules: list[str]) -> list[str]:
        allowed = set(tenant_modules or [])
        selected = sorted({m.strip() for m in (requested or []) if m and m.strip() in allowed})
        unknown = sorted({m.strip() for m in (requested or []) if m and m.strip() not in allowed})
        if unknown:
            raise HTTPException(
                status_code=400,
                detail=f"Do‘konda ochiq bo‘lmagan modullar: {', '.join(unknown)}",
            )
        return selected

    def create_employee(
        self,
        tenant_id: int,
        tenant_modules: list[str],
        payload: EmployeeCreate,
        authorization: str | None,
    ) -> Employee:
        role = resolve_role(payload.role_id, authorization)
        phone = self._ensure_unique_phone(tenant_id, payload.phone)
        modules = self._filter_modules(payload.modules, tenant_modules)

        employee = Employee(
            tenant_id=tenant_id,
            name=payload.name.strip(),
            phone=phone,
            password_hash=hash_password(payload.password),
            role_id=int(role["id"]),
            role_name=str(role["name"]),
            role_code=str(role["code"]),
            modules=modules,
            is_active=True,
        )
        self.db.add(employee)
        self.db.commit()
        self.db.refresh(employee)
        return employee

    def update_employee(
        self,
        tenant_id: int,
        tenant_modules: list[str],
        employee_id: int,
        payload: EmployeeUpdate,
        authorization: str | None,
    ) -> Employee:
        employee = self.get_employee(tenant_id, employee_id)
        data = payload.model_dump(exclude_unset=True)

        if "name" in data and data["name"] is not None:
            employee.name = data["name"].strip()
        if "phone" in data and data["phone"] is not None:
            employee.phone = self._ensure_unique_phone(tenant_id, data["phone"], exclude_id=employee_id)
        if "password" in data and data["password"]:
            employee.password_hash = hash_password(data["password"])
        if "role_id" in data and data["role_id"] is not None:
            role = resolve_role(int(data["role_id"]), authorization)
            employee.role_id = int(role["id"])
            employee.role_name = str(role["name"])
            employee.role_code = str(role["code"])
        if "modules" in data and data["modules"] is not None:
            employee.modules = self._filter_modules(data["modules"], tenant_modules)
        if "is_active" in data and data["is_active"] is not None:
            employee.is_active = bool(data["is_active"])

        self.db.commit()
        self.db.refresh(employee)
        return employee

    def delete_employee(self, tenant_id: int, employee_id: int) -> None:
        employee = self.get_employee(tenant_id, employee_id)
        self.db.delete(employee)
        self.db.commit()
