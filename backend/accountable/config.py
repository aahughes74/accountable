"""Settings read from environment variables."""

import os
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATABASE = ROOT / "data" / "accountable.db"


class MissingSetting(RuntimeError):
    def __init__(self, name: str) -> None:
        super().__init__(f"{name} is not set. Add it to .env, or to the environment.")


def _required(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise MissingSetting(name)
    return value


def database_url() -> str:
    """The database for development and the reset command. Never DATABASE_URL."""
    return os.environ.get("ACCOUNTABLE_DATABASE_URL") or f"sqlite:///{DEFAULT_DATABASE.as_posix()}"


def built_database_url() -> str:
    """The database for the built app. The override is for tests."""
    return os.environ.get("ACCOUNTABLE_DATABASE_URL") or _required("DATABASE_URL")


def supabase_url() -> str:
    return _required("SUPABASE_URL").rstrip("/")


def frontend_folder() -> Path:
    """Where the built frontend is. The override is for tests."""
    return Path(os.environ.get("ACCOUNTABLE_DIST") or ROOT / "frontend" / "dist")


def public_host() -> str | None:
    """The app's own onrender.com name, which Render sets."""
    return os.environ.get("RENDER_EXTERNAL_HOSTNAME")


def today_override() -> date | None:
    """A fixed date for tests. Unset when the app is in use."""
    value = os.environ.get("ACCOUNTABLE_TODAY")
    return date.fromisoformat(value) if value else None
