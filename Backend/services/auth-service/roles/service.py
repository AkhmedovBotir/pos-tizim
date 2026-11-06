from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from roles.models import Role
from roles.schemas import RoleCreate, RoleUpdate


class RoleService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_roles(self) -> list[Role]:
        return list(self.db.scalars(select(Role).order_by(Role.id.asc())).all())

    def list_active_roles(self) -> list[Role]:
        return list(
            self.db.scalars(
                select(Role).where(Role.is_active.is_(True)).order_by(Role.id.asc())
            ).all()
        )

    def get_role(self, role_id: int) -> Role:
        role = self.db.get(Role, role_id)
        if not role:
            raise HTTPException(status_code=404, detail="Rol topilmadi")
        return role

    def _normalize_code(self, code: str) -> str:
        return code.strip().lower()

    def _ensure_unique_code(self, code: str, exclude_id: int | None = None) -> str:
        normalized = self._normalize_code(code)
        query = select(Role).where(Role.code == normalized)
        if exclude_id is not None:
            query = query.where(Role.id != exclude_id)
        if self.db.scalar(query):
            raise HTTPException(status_code=400, detail="Bu code band")
        return normalized

    def create_role(self, payload: RoleCreate) -> Role:
        code = self._ensure_unique_code(payload.code)
        role = Role(
            name=payload.name.strip(),
            code=code,
            description=(payload.description or "").strip() or None,
            permissions=[],
            is_active=payload.is_active,
        )
        self.db.add(role)
        self.db.commit()
        self.db.refresh(role)
        return role

    def update_role(self, role_id: int, payload: RoleUpdate) -> Role:
        role = self.get_role(role_id)
        data = payload.model_dump(exclude_unset=True)

        if "code" in data and data["code"]:
            role.code = self._ensure_unique_code(data["code"], exclude_id=role_id)
        if "name" in data and data["name"] is not None:
            role.name = data["name"].strip()
        if "description" in data:
            desc = data["description"]
            role.description = (desc or "").strip() or None
        if "is_active" in data and data["is_active"] is not None:
            role.is_active = bool(data["is_active"])

        self.db.commit()
        self.db.refresh(role)
        return role

    def delete_role(self, role_id: int) -> None:
        role = self.get_role(role_id)
        self.db.delete(role)
        self.db.commit()

    def seed_defaults(self) -> None:
        defaults = [
            {
                "name": "Kassir",
                "code": "cashier",
                "description": "Savdo va kassa amallari",
            },
            {
                "name": "Omborchi",
                "code": "warehouse",
                "description": "Ombor va katalog",
            },
            {
                "name": "Do‘kon admini",
                "code": "store_admin",
                "description": "Do‘kon ichidagi to‘liq boshqaruv",
            },
        ]
        for item in defaults:
            exists = self.db.scalar(select(Role).where(Role.code == item["code"]))
            if exists:
                continue
            self.db.add(
                Role(
                    name=item["name"],
                    code=item["code"],
                    description=item["description"],
                    permissions=[],
                    is_active=True,
                )
            )
        self.db.commit()
