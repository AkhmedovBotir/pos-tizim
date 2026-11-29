from collections.abc import Generator
import os

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from core.config import settings

os.environ.setdefault("PGCLIENTENCODING", "UTF8")

connect_args: dict = {}
if settings.database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
else:
    connect_args = {"options": "-c client_encoding=UTF8"}

engine = create_engine(settings.database_url, pool_pre_ping=True, connect_args=connect_args)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_database_exists() -> None:
    """Agar DB yo‘q bo‘lsa, postgres ga ulanib yaratadi."""
    if not settings.database_url.startswith("postgresql"):
        return

    from urllib.parse import urlparse, unquote

    raw = settings.database_url.replace("postgresql+psycopg2://", "postgresql://", 1)
    parsed = urlparse(raw)
    db_name = (parsed.path or "/pos_auth").lstrip("/") or "pos_auth"
    user = unquote(parsed.username or "postgres")
    password = unquote(parsed.password or "")
    host = parsed.hostname or "localhost"
    port = parsed.port or 5432

    admin_url = (
        f"postgresql+psycopg2://{user}:{password}@{host}:{port}/postgres?sslmode=disable"
    )
    admin_engine = create_engine(admin_url, isolation_level="AUTOCOMMIT")
    try:
        with admin_engine.connect() as conn:
            exists = conn.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": db_name},
            ).scalar()
            if not exists:
                conn.execute(text(f'CREATE DATABASE "{db_name}"'))
    finally:
        admin_engine.dispose()


def migrate_columns() -> None:
    """Mavjud jadvalga yangi ustunlarni qo‘shish."""
    if not settings.database_url.startswith("postgresql"):
        return
    with engine.begin() as conn:
        conn.execute(
            text(
                "ALTER TABLE tenants "
                "ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NOT NULL DEFAULT ''"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE employees "
                "ADD COLUMN IF NOT EXISTS modules JSONB NOT NULL DEFAULT '[]'::jsonb"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE tenants "
                "ADD COLUMN IF NOT EXISTS store_code VARCHAR(12)"
            )
        )
        conn.execute(
            text(
                "CREATE UNIQUE INDEX IF NOT EXISTS uq_tenants_store_code "
                "ON tenants (store_code) WHERE store_code IS NOT NULL"
            )
        )


def select_tenants_without_code():
    from sqlalchemy import or_, select

    from tenants.models import Tenant

    return select(Tenant).where(or_(Tenant.store_code.is_(None), Tenant.store_code == ""))


def backfill_store_codes() -> None:
    """Mavjud do‘konlarga store_code berish."""
    from tenants.store_code import allocate_store_code

    db = SessionLocal()
    try:
        rows = list(db.scalars(select_tenants_without_code()).all())
        dirty = False
        for tenant in rows:
            tenant.store_code = allocate_store_code(db)
            dirty = True
        if dirty:
            db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


def init_db() -> None:
    from branches import models as _branches  # noqa: F401
    from employees import models as _employees  # noqa: F401
    from tenants import models as _tenants  # noqa: F401

    try:
        ensure_database_exists()
        Base.metadata.create_all(bind=engine)
        migrate_columns()
        backfill_store_codes()
    except Exception as exc:
        raise RuntimeError(
            "PostgreSQL ga ulanib bo‘lmadi. .env dagi DB_* ni tekshiring "
            f"va `CREATE DATABASE` qiling. Sabab: {exc}"
        ) from exc
