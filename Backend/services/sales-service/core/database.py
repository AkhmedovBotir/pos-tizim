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
    db_name = (parsed.path or "/pos_sales").lstrip("/") or "pos_sales"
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
    """Mavjud sales jadvaliga nasiya ustunlari."""
    if not settings.database_url.startswith("postgresql"):
        return
    with engine.begin() as conn:
        conn.execute(
            text(
                "ALTER TABLE sales "
                "ADD COLUMN IF NOT EXISTS credit_amount NUMERIC(14, 2) NOT NULL DEFAULT 0"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE sales "
                "ADD COLUMN IF NOT EXISTS customer_id INTEGER"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE sales "
                "ADD COLUMN IF NOT EXISTS customer_name VARCHAR(160)"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE sales "
                "ADD COLUMN IF NOT EXISTS client_uuid VARCHAR(64)"
            )
        )
        conn.execute(
            text(
                "CREATE UNIQUE INDEX IF NOT EXISTS ux_sales_tenant_client_uuid "
                "ON sales (tenant_id, client_uuid) "
                "WHERE client_uuid IS NOT NULL"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE customers "
                "ADD COLUMN IF NOT EXISTS loyalty_points NUMERIC(14, 2) NOT NULL DEFAULT 0"
            )
        )
        for table in ("sales", "shifts"):
            conn.execute(
                text(
                    f"ALTER TABLE {table} "
                    "ADD COLUMN IF NOT EXISTS branch_id INTEGER NOT NULL DEFAULT 0"
                )
            )
            conn.execute(
                text(
                    f"CREATE INDEX IF NOT EXISTS ix_{table}_branch_id ON {table} (branch_id)"
                )
            )
        # Oddiy chek sozlamalari (shablon o‘rniga)
        for col, ddl in (
            ("paper_width_mm", "INTEGER NOT NULL DEFAULT 58"),
            ("logo_path", "VARCHAR(255)"),
            ("logo_width_percent", "INTEGER NOT NULL DEFAULT 40"),
            ("show_logo", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("show_meta", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("show_items", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("show_totals", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("header_lines", "JSON NOT NULL DEFAULT '[]'::json"),
            ("footer_lines", "JSON NOT NULL DEFAULT '[]'::json"),
        ):
            conn.execute(
                text(
                    f"ALTER TABLE ereceipt_settings ADD COLUMN IF NOT EXISTS {col} {ddl}"
                )
            )


def init_db() -> None:
    from shifts import models as _shifts  # noqa: F401
    from sales import models as _sales  # noqa: F401
    from returns import models as _returns  # noqa: F401
    from credit import models as _credit  # noqa: F401
    from loyalty import models as _loyalty  # noqa: F401
    from reservations import models as _reservations  # noqa: F401
    from market import models as _market  # noqa: F401
    from ereceipt import models as _ereceipt  # noqa: F401
    from finance import models as _finance  # noqa: F401
    from payroll import models as _payroll  # noqa: F401
    from motivation import models as _motivation  # noqa: F401
    from devices import models as _devices  # noqa: F401
    from audit import models as _audit  # noqa: F401
    from reports import models as _reports  # noqa: F401

    try:
        ensure_database_exists()
        Base.metadata.create_all(bind=engine)
        migrate_columns()
    except Exception as exc:
        raise RuntimeError(
            "PostgreSQL ga ulanib bo‘lmadi. .env dagi DB_* / SALES_DB_NAME ni tekshiring. "
            f"Sabab: {exc}"
        ) from exc
