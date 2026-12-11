from pathlib import Path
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

    JWT_SECRET_KEY: str = "dev-only-change-before-deploy-9b8c7d6e5f4a3b2c1d0e"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    FRONTEND_URL: str = "http://localhost:5173"

    UPLOAD_DIR: str = "uploads"
    PRIVATE_UPLOAD_DIR: str = "private_uploads"
    MAX_UPLOAD_SIZE_MB: int = 5

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    EMAIL_FROM: str = "noreply@eventplatform.local"

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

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
