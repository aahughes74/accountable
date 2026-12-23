"""Settings read from environment variables."""

import os
from datetime import date
from pathlib import Path

DEFAULT_DATABASE = Path(__file__).resolve().parents[2] / "data" / "accountable.db"


def database_url() -> str:
    return os.environ.get("ACCOUNTABLE_DATABASE_URL") or f"sqlite:///{DEFAULT_DATABASE.as_posix()}"


def today_override() -> date | None:
    """A fixed date for tests. Unset when the app is in use."""
    value = os.environ.get("ACCOUNTABLE_TODAY")
    return date.fromisoformat(value) if value else None
