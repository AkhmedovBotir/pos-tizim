from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "POS Backend"
    environment: str = "development"

    db_host: str = Field(default="localhost", alias="DB_HOST")
    db_port: int = Field(default=5432, alias="DB_PORT")
    db_user: str = Field(default="postgres", alias="DB_USER")
    db_password: str = Field(default="123456", alias="DB_PASSWORD")
    db_sslmode: str = Field(default="disable", alias="DB_SSLMODE")

    auth_db_name: str = Field(default="pos_auth", alias="AUTH_DB_NAME")
    tenant_db_name: str = Field(default="pos_tenant", alias="TENANT_DB_NAME")
    catalog_db_name: str = Field(default="pos_catalog", alias="CATALOG_DB_NAME")
    sales_db_name: str = Field(default="pos_sales", alias="SALES_DB_NAME")

    jwt_secret: str = Field(default="change-me-in-production", alias="JWT_SECRET")
    jwt_algorithm: str = "HS256"
    cors_origins: str = Field(
        default="http://localhost:5173,http://localhost:5174,https://milliycrm.uz,https://api.milliycrm.uz,https://admin.milliycrm.uz,https://store.milliycrm.uz,http://milliycrm.uz,http://api.milliycrm.uz,http://admin.milliycrm.uz,http://store.milliycrm.uz",
        alias="CORS_ORIGINS",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        origins: list[str] = []
        for item in self.cors_origins.split(","):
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

    def sync_url(self, db_name: str) -> str:
        return (
            f"postgresql+psycopg2://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{db_name}"
            f"?sslmode={self.db_sslmode}"
        )

    def async_url(self, db_name: str) -> str:
        return (
            f"postgresql+asyncpg://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{db_name}"
        )


settings = Settings()
