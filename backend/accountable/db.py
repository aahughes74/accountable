"""The database engine, transactions and what every business area's tables share."""

import sqlite3
from collections.abc import Generator, Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path

from alembic import command
from alembic.config import Config
from fastapi import Request
from sqlalchemy import (
    BigInteger,
    Column,
    Connection,
    DateTime,
    Dialect,
    Engine,
    Integer,
    MetaData,
    RowMapping,
    Select,
    String,
    Table,
    TypeDecorator,
    create_engine,
    event,
    false,
    func,
    insert,
    inspect,
    make_url,
    select,
    update,
)
from sqlalchemy.pool import ConnectionPoolEntry

from accountable.errors import NotFound

metadata = MetaData()

MIGRATIONS = Path(__file__).parent / "migrations"
# Any number will do, as long as every change asks for the same one
WRITE_LOCK = 4_162_026
# Wide on Postgres, so that no id in a web address is too big to ask for. SQLite only counts up
# ids in a column declared INTEGER
ID = BigInteger().with_variant(Integer, "sqlite")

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

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return value.astimezone(UTC) if value else None

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        if value is None:
            return None
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def _check_foreign_keys(connection: sqlite3.Connection, record: ConnectionPoolEntry) -> None:
    connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)


def open_engine(url: str) -> Engine:
    parsed = make_url(url)
    if parsed.get_backend_name() != "sqlite":
        # prepare_threshold: Supabase's poolers can't always keep prepared statements
        return create_engine(
            parsed.set(drivername="postgresql+psycopg"),
            connect_args={"prepare_threshold": None},
            pool_pre_ping=True,
        )
    if parsed.database:
        Path(parsed.database).parent.mkdir(parents=True, exist_ok=True)
    # IMMEDIATE takes the write lock when a transaction starts, so two changes can't interleave
    engine = create_engine(parsed, connect_args={"isolation_level": "IMMEDIATE"})
    event.listen(engine, "connect", _check_foreign_keys)
    return engine


def _lock(connection: Connection) -> None:
    """Makes other changes wait until this transaction ends."""
    if connection.dialect.name == "postgresql":
        connection.execute(select(func.pg_advisory_xact_lock(WRITE_LOCK)))


@contextmanager
def transaction(engine: Engine) -> Generator[Connection]:
    """All changes made inside are saved together, or not at all."""
    with engine.begin() as connection:
        _lock(connection)
        # sqlite3 only starts a transaction at the first write. This one changes nothing, and
        # makes what is read next part of the transaction.
        connection.execute(update(app_meta).where(false()).values(value=""))
        yield connection


def migration_config() -> Config:
    config = Config()
    config.set_main_option("script_location", MIGRATIONS.as_posix())
    return config


def migrate(engine: Engine) -> None:
    """Brings a database's tables up to date, keeping its data. All of it happens, or none."""
    sqlite = engine.dialect.name == "sqlite"
    # sqlite3 leaves changes to tables outside its transactions unless it is told otherwise
    own = create_engine(engine.url, connect_args={"autocommit": False}) if sqlite else engine
    config = migration_config()
    try:
        with own.begin() as connection:
            _lock(connection)
            config.attributes["connection"] = connection
            tables = inspect(connection)
            # A local file made before there were migrations
            if sqlite and tables.has_table("app_meta") and not tables.has_table("alembic_version"):
                command.stamp(config, "0001")
            command.upgrade(config, "head")
    finally:
        if own is not engine:
            own.dispose()


def reading(request: Request) -> Iterator[Connection]:
    with request.app.state.engine.connect() as connection:
        yield connection


def writing(request: Request) -> Iterator[Connection]:
    with transaction(request.app.state.engine) as connection:
        yield connection


def add(connection: Connection, table: Table, values: dict) -> int:
    """Inserts a row and returns its id."""
    return connection.execute(insert(table).values(values).returning(table.c.id)).scalar_one()


def first(connection: Connection, query: Select, what: str) -> RowMapping:
    """The row a query finds, or a 404."""
    row = connection.execute(query).mappings().first()
    if row is None:
        raise NotFound(what)
    return row


def fetch(connection: Connection, table: Table, record_id: int, what: str) -> RowMapping:
    """One row by its id, or a 404."""
    return first(connection, select(table).where(table.c.id == record_id), what)
