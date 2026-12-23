import os
from dataclasses import dataclass, field
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent


def _parse_int_set(raw: str) -> set[int]:
    result: set[int] = set()
    for part in raw.split(","):
        part = part.strip()
        if part.isdigit():
            result.add(int(part))
    return result


@dataclass(frozen=True)
class Settings:
    app_name: str = "Onalar do'koni — Telegram Super App API"
    telegram_bot_token: str = field(
        default_factory=lambda: os.getenv("TELEGRAM_BOT_TOKEN", "dev_bot_token")
    )
    telegram_operator_chat_id: str = field(
        default_factory=lambda: os.getenv("TELEGRAM_OPERATOR_CHAT_ID", "")
    )
    telegram_admin_ids: set[int] = field(
        default_factory=lambda: _parse_int_set(os.getenv("TELEGRAM_ADMIN_IDS", ""))
    )
    admin_login: str = field(default_factory=lambda: os.getenv("ADMIN_LOGIN", "OnaAdmin"))
    admin_password: str = field(default_factory=lambda: os.getenv("ADMIN_PASSWORD", "4567Ona"))
    admin_token_secret: str = field(
        default_factory=lambda: os.getenv("ADMIN_TOKEN_SECRET", "onago_admin_hmac_secret_2027")
    )
    allow_dev_auth: bool = field(
        default_factory=lambda: os.getenv("ALLOW_DEV_AUTH", "true").lower() == "true"
    )
    init_data_max_age_seconds: int = field(
        default_factory=lambda: int(os.getenv("INIT_DATA_MAX_AGE_SECONDS", "86400"))
    )
    database_url: str = field(
        default_factory=lambda: os.getenv(
            "DATABASE_URL", f"sqlite:///{(BASE_DIR / 'onalar_dokoni.db').as_posix()}"
        )
    )
    redis_url: str = field(default_factory=lambda: os.getenv("REDIS_URL", ""))
    ai_provider: str = field(default_factory=lambda: os.getenv("AI_PROVIDER", "gemini"))
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    openai_api_key: str = field(default_factory=lambda: os.getenv("OPENAI_API_KEY", ""))
    backup_dir: Path = field(
        default_factory=lambda: Path(os.getenv("BACKUP_DIR", str(BASE_DIR.parent / "backups")))
    )
    backup_retention_days: int = field(
        default_factory=lambda: int(os.getenv("BACKUP_RETENTION_DAYS", "14"))
    )


settings = Settings()
