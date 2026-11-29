"""Qisqa do‘kon ID (store_code) — 6 belgi [0-9A-Z]."""

from __future__ import annotations

import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from tenants.models import Tenant

STORE_CODE_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
STORE_CODE_LEN = 6


def generate_store_code(length: int = STORE_CODE_LEN) -> str:
    return "".join(secrets.choice(STORE_CODE_ALPHABET) for _ in range(length))


def normalize_store_code(raw: str | None) -> str:
    return (raw or "").strip().upper()


def allocate_store_code(db: Session, *, attempts: int = 24) -> str:
    for _ in range(max(1, attempts)):
        code = generate_store_code()
        exists = db.scalar(select(Tenant.id).where(Tenant.store_code == code))
        if not exists:
            return code
    for _ in range(attempts):
        code = generate_store_code(STORE_CODE_LEN + 1)
        exists = db.scalar(select(Tenant.id).where(Tenant.store_code == code))
        if not exists:
            return code
    raise RuntimeError("store_code generatsiya qilinmadi")


def ensure_tenant_store_code(db: Session, tenant: Tenant) -> str:
    if tenant.store_code and str(tenant.store_code).strip():
        return str(tenant.store_code).strip().upper()
    tenant.store_code = allocate_store_code(db)
    db.add(tenant)
    db.commit()
    db.refresh(tenant)
    return str(tenant.store_code)
