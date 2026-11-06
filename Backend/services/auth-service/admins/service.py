from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from admins.models import Admin
from admins.schemas import AdminCreate, AdminUpdate
from core.security import hash_password


class AdminService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_admins(self) -> list[Admin]:
        return list(self.db.scalars(select(Admin).order_by(Admin.id.desc())).all())

    def get_admin(self, admin_id: int) -> Admin:
        admin = self.db.get(Admin, admin_id)
        if not admin:
            raise HTTPException(status_code=404, detail="Admin topilmadi")
        return admin

    def create_admin(self, payload: AdminCreate) -> Admin:
        exists = self.db.scalar(select(Admin).where(Admin.username == payload.username.strip()))
        if exists:
            raise HTTPException(status_code=400, detail="Bu username band")

        admin = Admin(
            name=payload.name.strip(),
            phone=payload.phone.strip(),
            username=payload.username.strip(),
            password_hash=hash_password(payload.password),
        )
        self.db.add(admin)
        self.db.commit()
        self.db.refresh(admin)
        return admin

    def update_admin(self, admin_id: int, payload: AdminUpdate) -> Admin:
        admin = self.get_admin(admin_id)
        data = payload.model_dump(exclude_unset=True)

        if "username" in data and data["username"]:
            username = data["username"].strip()
            conflict = self.db.scalar(
                select(Admin).where(Admin.username == username, Admin.id != admin_id)
            )
            if conflict:
                raise HTTPException(status_code=400, detail="Bu username band")
            admin.username = username

        if "name" in data and data["name"] is not None:
            admin.name = data["name"].strip()
        if "phone" in data and data["phone"] is not None:
            admin.phone = data["phone"].strip()
        if "password" in data and data["password"]:
            admin.password_hash = hash_password(data["password"])

        self.db.commit()
        self.db.refresh(admin)
        return admin

    def delete_admin(self, admin_id: int, current_admin_id: int) -> None:
        if current_admin_id == admin_id:
            raise HTTPException(status_code=400, detail="O‘zingizni o‘chira olmaysiz")

        admin = self.get_admin(admin_id)
        count = len(list(self.db.scalars(select(Admin.id)).all()))
        if count <= 1:
            raise HTTPException(status_code=400, detail="Oxirgi adminni o‘chirib bo‘lmaydi")

        self.db.delete(admin)
        self.db.commit()

    def create_seed_admin(self, *, name: str, phone: str, username: str, password: str) -> Admin:
        exists = self.db.scalar(select(Admin).where(Admin.username == username))
        if exists:
            raise ValueError(f"'{username}' username allaqachon mavjud (id={exists.id}).")

        admin = Admin(
            name=name,
            phone=phone,
            username=username,
            password_hash=hash_password(password),
        )
        self.db.add(admin)
        self.db.commit()
        self.db.refresh(admin)
        return admin
