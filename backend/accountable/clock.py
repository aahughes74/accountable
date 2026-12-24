"""The only place that reads today's date or the time."""

from collections.abc import Generator
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import UTC, date, datetime

from accountable import config

_pinned: ContextVar[datetime | None] = ContextVar("pinned", default=None)


@contextmanager
def at(moment: datetime) -> Generator[None]:
    """Makes changes inside happen at another moment. Used to build the sample data's history."""
    token = _pinned.set(moment)
    try:
        yield
    finally:
        _pinned.reset(token)


def today() -> date:
    """The computer's local date."""
    pinned = _pinned.get()
    if pinned:
        return pinned.astimezone().date()
    return config.today_override() or date.today()


def now() -> datetime:
    """The time in UTC, on the same day as today()."""
    local = _pinned.get() or datetime.combine(today(), datetime.now().time())
    return local.astimezone(UTC)
