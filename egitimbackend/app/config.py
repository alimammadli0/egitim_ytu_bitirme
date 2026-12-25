"""Settings, read from egitimbackend/.env."""
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    google_api_key: str = ""
    tavily_api_key: str | None = None
    yok_supabase_url: str = ""
    yok_supabase_key: str = ""
    model: str = "gemini-3.8-flash"
    thinking: str = "low"  # more thinking makes every answer slower
    embed_model: str = "gemini-embedding-001"
    base_url: str = "http://127.0.0.1:8000"
    data_dir: Path = ROOT / "data"


settings = Settings()
