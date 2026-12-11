import os
from functools import lru_cache
from typing import List

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "ESTORA"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"
    FRONTEND_URL: str = "http://localhost:3000"
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    DATABASE_URL: str = "sqlite:///./estora_dev.db"
    TEST_DATABASE_URL: str = "sqlite:///./estora_test.db"

    JWT_SECRET_KEY: str = "dev-only-change-in-production-estora-64-byte-secret-key-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"

    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    STORAGE_BACKEND: str = "local"
    LOCAL_UPLOAD_DIR: str = "./uploads"
    S3_ENDPOINT_URL: str = "http://localhost:9000"
    S3_ACCESS_KEY_ID: str = ""
    S3_SECRET_ACCESS_KEY: str = ""
    S3_BUCKET_NAME: str = "estora-media"
    S3_REGION: str = "eu-central-1"
    MAX_UPLOAD_SIZE_MB: int = 10

    AI_PROVIDER: str = "deterministic_fallback"
    AI_MODEL: str = "gpt-4o-mini"
    AI_EMBEDDING_MODEL: str = "text-embedding-3-small"
    OPENAI_API_KEY: str = ""
    ANTHROPIC_API_KEY: str = ""
    GEMINI_API_KEY: str = ""

    LANGFUSE_ENABLED: bool = False
    LANGFUSE_PUBLIC_KEY: str = ""
    LANGFUSE_SECRET_KEY: str = ""
    LANGFUSE_HOST: str = "https://cloud.langfuse.com"

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors(cls, v: object) -> List[str]:
        if isinstance(v, str):
            import json

            if v.strip().startswith("["):
                return json.loads(v)
            return [item.strip() for item in v.split(",") if item.strip()]
        return list(v) if isinstance(v, (list, tuple)) else ["http://localhost:3000"]

    @model_validator(mode="after")
    def configure_vercel_and_validate_secrets(self) -> "Settings":
        # Vercel deployments use a read-only bundle filesystem; only /tmp is writable.
        if os.environ.get("VERCEL"):
            if self.LOCAL_UPLOAD_DIR == "./uploads":
                self.LOCAL_UPLOAD_DIR = "/tmp/estora-uploads"
            if self.DATABASE_URL == "sqlite:///./estora_dev.db":
                self.DATABASE_URL = "sqlite:////tmp/estora_dev.db"
            for vercel_host_var in ("VERCEL_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
                host = os.environ.get(vercel_host_var, "").strip()
                if host:
                    origin = host if host.startswith("http") else f"https://{host}"
                    if origin not in self.CORS_ORIGINS:
                        self.CORS_ORIGINS.append(origin)

        if self.APP_ENV == "production":
            insecure_markers = ("dev-only", "change-this", "changeme", "secret-key")
            key_lower = self.JWT_SECRET_KEY.lower()
            if len(self.JWT_SECRET_KEY) < 32 or any(m in key_lower for m in insecure_markers):
                raise ValueError(
                    "JWT_SECRET_KEY must be a unique >=32-char secret when APP_ENV=production"
                )
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
