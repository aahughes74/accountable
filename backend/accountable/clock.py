"""The only place that reads today's date or the time."""

from datetime import UTC, date, datetime

from accountable import config


def today() -> date:
    """The computer's local date."""
    return config.today_override() or date.today()


def now() -> datetime:
    """The time in UTC, on the same day as today()."""
    local = datetime.combine(today(), datetime.now().time())
    return local.astimezone(UTC)
