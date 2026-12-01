from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Home Made Food API"
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    database_url: str = ""
    jwt_secret: str = ""
    admin_bootstrap_code: str = ""
    jwt_issuer: str = "home-made-food-api"
    jwt_audience: str = "home-made-food-web"
    access_token_minutes: int = 15
    refresh_token_days: int = 14
    secure_cookies: bool = False
    cors_origins: str = "http://127.0.0.1:5173,http://localhost:5173"

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
