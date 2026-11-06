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
    db_name = (parsed.path or "/pos_catalog").lstrip("/") or "pos_catalog"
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


def init_db() -> None:
    from categories import models as _categories  # noqa: F401
    from products import models as _products  # noqa: F401

    try:
        ensure_database_exists()
        Base.metadata.create_all(bind=engine)
    except Exception as exc:
        raise RuntimeError(
            "PostgreSQL ga ulanib bo‘lmadi. .env dagi DB_* / CATALOG_DB_NAME ni tekshiring. "
            f"Sabab: {exc}"
        ) from exc
