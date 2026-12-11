from pathlib import Path
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve the monorepo root so backend/.env or root .env both work seamlessly.
ROOT_DIR = Path(__file__).resolve().parents[3]
BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    PROJECT_NAME: str = "Event Management & Registration Platform"
    DATABASE_URL: str = "postgresql+psycopg://ems_user:ems_password@localhost:5434/ems_db"
    DATABASE_URL_UNPOOLED: str = ""

    JWT_SECRET_KEY: str = "dev-only-change-before-deploy-9b8c7d6e5f4a3b2c1d0e"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    FRONTEND_URL: str = "http://localhost:5173"

    UPLOAD_DIR: str = "uploads"
    PRIVATE_UPLOAD_DIR: str = "private_uploads"
    MAX_UPLOAD_SIZE_MB: int = 5

    BREVO_API_KEY: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    EMAIL_FROM: str = "noreply@eventplatform.local"

    @field_validator("DATABASE_URL", "DATABASE_URL_UNPOOLED", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        """Ensure Neon/cloud postgres:// or postgresql:// URLs use psycopg v3 driver."""
        if not isinstance(value, str):
            return value
        trimmed = value.strip().strip('"').strip("'")
        if trimmed.startswith("postgres://"):
            return f"postgresql+psycopg://{trimmed[len('postgres://'):]}"
        if trimmed.startswith("postgresql://"):
            return f"postgresql+psycopg://{trimmed[len('postgresql://'):]}"
        return trimmed

    @property
    def migration_database_url(self) -> str:
        """Prefer Neon direct/unpooled connection for Alembic schema migrations."""
        return self.DATABASE_URL_UNPOOLED or self.DATABASE_URL

    @property
    def cors_origins_list(self) -> list[str]:
        origins: list[str] = []
        for raw in self.CORS_ORIGINS.split(","):
            origin = raw.strip().strip('"').strip("'").rstrip("/")
            if not origin:
                continue
            if not origin.startswith(("http://", "https://")):
                origin = f"https://{origin}"
            origins.append(origin)
        return origins

    @property
    def upload_path(self) -> Path:
        path = Path(self.UPLOAD_DIR)
        if not path.is_absolute():
            path = BACKEND_DIR / path
        return path

    @property
    def private_upload_path(self) -> Path:
        path = Path(self.PRIVATE_UPLOAD_DIR)
        if not path.is_absolute():
            path = BACKEND_DIR / path
        return path


settings = Settings()
