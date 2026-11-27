import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(
            str(BASE_DIR / ".env"),
            str(ROOT_DIR / ".env"),
            str(ROOT_DIR / ".env.local"),
        ),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "FriendGraph"
    ENVIRONMENT: str = "development"
    SECRET_KEY: str = "dev-change-me-in-production-friendgraph-secret-key-64chars"
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/friendgraph"
    DATABASE_URL_UNPOOLED: str = ""
    NEON_BRANCH: str = ""
    NEON_BRANCH_ID: str = ""
    FRONTEND_URL: str = "http://localhost:3000"
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    CORS_ORIGIN_REGEX: str = ""

    SESSION_COOKIE_NAME: str = "fg_session"
    CSRF_COOKIE_NAME: str = "fg_csrf"
    SESSION_EXPIRE_DAYS: int = 14
    COOKIE_SECURE: bool | None = None
    COOKIE_SAMESITE: str = "lax"

    UPLOAD_DIR: str = str(BASE_DIR / "uploads")
    MAX_UPLOAD_MB: int = 5

    # Optional S3-compatible object storage (Cloudflare R2, AWS S3, Neon Object Storage)
    S3_BUCKET: str = ""
    S3_ENDPOINT_URL: str = ""
    S3_ACCESS_KEY_ID: str = ""
    S3_SECRET_ACCESS_KEY: str = ""
    S3_REGION: str = "us-east-1"

    @property
    def effective_cookie_secure(self) -> bool:
        if self.COOKIE_SECURE is not None:
            return self.COOKIE_SECURE
        return self.ENVIRONMENT.lower() == "production"

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]
        fe = self.FRONTEND_URL.strip().rstrip("/")
        if fe and fe not in origins:
            origins.append(fe)
        return origins

    @property
    def sqlalchemy_database_url(self) -> str:
        return normalize_pg_url(self.DATABASE_URL)

    @property
    def migration_database_url(self) -> str:
        raw = self.DATABASE_URL_UNPOOLED or self.DATABASE_URL
        return normalize_pg_url(raw)


def normalize_pg_url(url: str) -> str:
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://") and "+psycopg" not in url:
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


settings = Settings()
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
