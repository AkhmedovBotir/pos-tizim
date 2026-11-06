import os
from pathlib import Path

from dotenv import load_dotenv

SERVICE_ROOT = Path(__file__).resolve().parents[1]
BACKEND_ROOT = Path(__file__).resolve().parents[3]

load_dotenv(BACKEND_ROOT / ".env")
load_dotenv(SERVICE_ROOT / ".env", override=True)
os.environ.setdefault("PGCLIENTENCODING", "UTF8")

DEFAULT_CORS_ORIGINS = (
    "http://localhost,https://localhost,http://127.0.0.1,https://127.0.0.1,"
    "capacitor://localhost,ionic://localhost,"
    "http://localhost:5173,http://localhost:5174,http://localhost:3000,http://localhost:8080,"
    "https://milliycrm.uz,https://api.milliycrm.uz,https://admin.milliycrm.uz,https://store.milliycrm.uz,"
    "http://milliycrm.uz,http://api.milliycrm.uz,http://admin.milliycrm.uz,http://store.milliycrm.uz"
)


def parse_cors_origins(raw: str) -> list[str]:
    origins: list[str] = []
    for item in raw.split(","):
        val = item.strip().rstrip("/")
        if not val:
            continue
        if val == "*" or "://" in val or val == "null":
            if val not in origins:
                origins.append(val)
        else:
            for scheme in ("https://", "http://"):
                full = f"{scheme}{val}"
                if full not in origins:
                    origins.append(full)
    return origins or ["*"]


def build_database_url() -> str:
    explicit = os.getenv("INVENTORY_DATABASE_URL") or os.getenv("DATABASE_URL")
    if explicit:
        return explicit

    host = os.getenv("DB_HOST", "localhost")
    port = os.getenv("DB_PORT", "5432")
    user = os.getenv("DB_USER", "postgres")
    password = os.getenv("DB_PASSWORD", "123456")
    name = os.getenv("INVENTORY_DB_NAME") or os.getenv("DB_NAME", "pos_inventory")
    sslmode = os.getenv("DB_SSLMODE", "disable")

    return (
        f"postgresql+psycopg2://{user}:{password}"
        f"@{host}:{port}/{name}?sslmode={sslmode}"
    )


class Settings:
    app_name: str = "Inventory Service"
    app_version: str = "0.1.0"
    database_url: str = build_database_url()
    jwt_secret: str = os.getenv("JWT_SECRET", "change-me-in-production")
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    tenant_service_url: str = os.getenv("TENANT_SERVICE_URL", "http://127.0.0.1:8002")
    catalog_service_url: str = os.getenv("CATALOG_SERVICE_URL", "http://127.0.0.1:8003")
    sales_service_url: str = os.getenv("SALES_SERVICE_URL", "http://127.0.0.1:8005")
    internal_api_key: str = os.getenv("INTERNAL_API_KEY", "pos-internal-dev-key")
    cors_origins: list[str] = parse_cors_origins(
        os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
    )


settings = Settings()
