"""The database engine, transactions and what every business area's tables share."""

import sqlite3
from collections.abc import Generator, Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path

from fastapi import Request
from sqlalchemy import (
    Column,
    Connection,
    DateTime,
    Engine,
    MetaData,
    RowMapping,
    String,
    Table,
    TypeDecorator,
    create_engine,
    event,
    false,
    insert,
    make_url,
    select,
    update,
)

from accountable.errors import NotFound

metadata = MetaData()

app_meta = Table(
    "app_meta",
    metadata,
    Column("key", String, primary_key=True),
    Column("value", String, nullable=False),
)


class UtcDateTime(TypeDecorator):
    """Stores times in UTC and reads them back marked as UTC, which SQLite doesn't do itself."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect) -> datetime | None:
        return value.astimezone(UTC) if value else None

    def process_result_value(self, value: datetime | None, dialect) -> datetime | None:
        if value is None:
            return None
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def _check_foreign_keys(connection: sqlite3.Connection, record) -> None:
    connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)


def open_engine(url: str) -> Engine:
    parsed = make_url(url)
    if parsed.get_backend_name() != "sqlite":
        return create_engine(parsed)
    if parsed.database:
        Path(parsed.database).parent.mkdir(parents=True, exist_ok=True)
    # IMMEDIATE takes the write lock when a transaction starts, so two changes can't interleave
    engine = create_engine(parsed, connect_args={"isolation_level": "IMMEDIATE"})
    event.listen(engine, "connect", _check_foreign_keys)
    return engine


@contextmanager
def transaction(engine: Engine) -> Generator[Connection]:
    """All changes made inside are saved together, or not at all."""
    with engine.begin() as connection:
        # sqlite3 only starts a transaction at the first write. This one changes nothing, and
        # makes what is read next part of the transaction.
        connection.execute(update(app_meta).where(false()).values(value=""))
        yield connection


def reading(request: Request) -> Iterator[Connection]:
    with request.app.state.engine.connect() as connection:
        yield connection


def writing(request: Request) -> Iterator[Connection]:
    with transaction(request.app.state.engine) as connection:
        yield connection


def add(connection: Connection, table: Table, values: dict) -> int:
    """Inserts a row and returns its id."""
    return connection.execute(insert(table).values(values).returning(table.c.id)).scalar_one()


def fetch(connection: Connection, table: Table, record_id: int, what: str) -> RowMapping:
    """One row by its id, or a 404."""
    row = connection.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise NotFound(what)
    return row
