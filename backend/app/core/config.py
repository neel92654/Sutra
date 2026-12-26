from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Sutra Financial Intelligence API"
    app_version: str = "0.1.0"
    environment: str = "development"

    # Defaults to a local SQLite file ONLY when DATABASE_URL is not configured,
    # allowing instant local verification while supporting PostgreSQL in .env.
    database_url: str = "sqlite:///./sutra_demo.db"

    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    groq_timeout_seconds: float = 20.0

    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    rate_limit_per_minute: int = 60
    default_timezone: str = "Asia/Kolkata"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def is_groq_configured(self) -> bool:
        key = (self.groq_api_key or "").strip()
        return bool(key) and key != "your_groq_api_key"


settings = Settings()
