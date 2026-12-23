"""Settings read from environment variables."""

import os
from pathlib import Path

DEFAULT_DATABASE = Path(__file__).resolve().parents[2] / "data" / "accountable.db"


def database_url() -> str:
    return os.environ.get("ACCOUNTABLE_DATABASE_URL") or f"sqlite:///{DEFAULT_DATABASE.as_posix()}"
