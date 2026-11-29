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
    if not settings.database_url.startswith("postgresql"):
        return

    from urllib.parse import unquote, urlparse

    raw = settings.database_url.replace("postgresql+psycopg2://", "postgresql://", 1)
    parsed = urlparse(raw)
    db_name = (parsed.path or "/pos_inventory").lstrip("/") or "pos_inventory"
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
    """Mavjud jadvallarga ustunlar + multi-filial branch_id."""
    if not settings.database_url.startswith("postgresql"):
        return
    with engine.begin() as conn:
        conn.execute(
            text(
                "ALTER TABLE stock_receipts "
                "ADD COLUMN IF NOT EXISTS supplier_id INTEGER"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE stock_receipts "
                "ADD COLUMN IF NOT EXISTS supplier_name VARCHAR(160)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_stock_receipts_supplier_id "
                "ON stock_receipts (supplier_id)"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE stock_items "
                "ADD COLUMN IF NOT EXISTS image_url VARCHAR(512)"
            )
        )
        for table in ("stock_items", "stock_receipts", "stock_adjustments"):
            conn.execute(
                text(
                    f"ALTER TABLE {table} "
                    "ADD COLUMN IF NOT EXISTS branch_id INTEGER NOT NULL DEFAULT 0"
                )
            )
            conn.execute(
                text(
                    f"CREATE INDEX IF NOT EXISTS ix_{table}_branch_id "
                    f"ON {table} (branch_id)"
                )
            )
        conn.execute(
            text("ALTER TABLE stock_items DROP CONSTRAINT IF EXISTS uq_stock_tenant_product")
        )
        conn.execute(
            text(
                "DO $$ BEGIN "
                "IF NOT EXISTS ("
                "  SELECT 1 FROM pg_constraint WHERE conname = 'uq_stock_tenant_branch_product'"
                ") THEN "
                "  ALTER TABLE stock_items ADD CONSTRAINT uq_stock_tenant_branch_product "
                "  UNIQUE (tenant_id, branch_id, product_id); "
                "END IF; END $$;"
            )
        )


def init_db() -> None:
    from agent import models as _agent  # noqa: F401
    from stock import models as _stock  # noqa: F401
    from suppliers import models as _suppliers  # noqa: F401
    from supply import models as _supply  # noqa: F401

    try:
        ensure_database_exists()
        Base.metadata.create_all(bind=engine)
        migrate_columns()
    except Exception as exc:
        raise RuntimeError(
            "PostgreSQL ga ulanib bo‘lmadi. .env dagi DB_* / INVENTORY_DB_NAME ni tekshiring. "
            f"Sabab: {exc}"
        ) from exc
