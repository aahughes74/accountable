"""Bringing a database up to date keeps its data."""

import io
import re
from datetime import UTC, date, datetime

import pytest
from accountable import config, db
from accountable.crm.tables import activities, contacts, deals, organizations, stage_changes
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import Column, MetaData, String, Table, delete, inspect, select

NOW = datetime(2026, 1, 1, tzinfo=UTC)


@pytest.fixture
def engine():
    engine = db.open_engine(config.database_url())
    yield engine
    engine.dispose()


def old_database(engine) -> None:
    """A local file made before sign-in: the first tables, and no note of a migration."""
    settings = db.migration_config()
    with engine.begin() as connection:
        settings.attributes["connection"] = connection
        command.upgrade(settings, "0001")
    Table("alembic_version", MetaData(), Column("version_num", String)).drop(engine)


def reflected(engine, name: str) -> Table:
    return Table(name, MetaData(), autoload_with=engine)


def fill(engine) -> None:
    """One linked record of each kind, and a second organization that has been deleted."""
    stamps = {"created_at": NOW, "updated_at": NOW}
    org, contact, deal, activity, change = (
        reflected(engine, table.name)
        for table in (organizations, contacts, deals, activities, stage_changes)
    )
    with engine.begin() as connection:
        connection.execute(org.insert().values(name="Kept", **stamps))
        connection.execute(org.insert().values(name="Gone", **stamps))
        connection.execute(delete(org).where(org.c.id == 2))
        connection.execute(
            contact.insert().values(name="Ana", organization_id=1, status="lead", **stamps)
        )
        connection.execute(
            deal.insert().values(
                name="Renewal",
                organization_id=1,
                contact_id=1,
                stage="new",
                value=5,
                probability=10,
                close_date=date(2026, 2, 1),
                position=0,
                **stamps,
            )
        )
        connection.execute(
            activity.insert().values(
                type="note",
                description="Hello",
                happened_at=NOW,
                contact_id=1,
                deal_id=1,
                done=False,
                **stamps,
            )
        )
        connection.execute(
            change.insert().values(deal_id=1, from_stage="new", to_stage="won", changed_at=NOW)
        )


def test_an_old_database_keeps_its_data_links_and_id_counters(engine):
    old_database(engine)
    fill(engine)

    db.migrate(engine)

    with engine.connect() as connection:

        def rows(table):
            return connection.execute(select(table)).mappings().all()

        assert [row["name"] for row in rows(organizations)] == ["Kept"]
        assert rows(contacts)[0]["organization_id"] == 1
        assert (rows(deals)[0]["organization_id"], rows(deals)[0]["contact_id"]) == (1, 1)
        assert (rows(activities)[0]["contact_id"], rows(activities)[0]["deal_id"]) == (1, 1)
        assert rows(stage_changes)[0]["deal_id"] == 1
        assert rows(contacts)[0]["created_by"] is None
    with db.transaction(engine) as connection:
        stamps = {"created_at": NOW, "updated_at": NOW}
        added = db.add(connection, organizations, {"name": "New", **stamps})
    assert added == 3


def test_the_migrations_make_the_tables_the_code_expects(engine):
    db.migrate(engine)

    with engine.connect() as connection:
        context = MigrationContext.configure(connection)
        assert compare_metadata(context, db.metadata) == []


def test_migrating_again_changes_nothing(engine):
    db.migrate(engine)
    db.migrate(engine)

    assert inspect(engine).has_table("people")


def test_a_migration_that_fails_leaves_the_database_as_it_was(engine):
    old_database(engine)
    Table("people", MetaData(), Column("id", String)).create(engine)

    with pytest.raises(Exception, match="already exists"):
        db.migrate(engine)

    tables = inspect(engine)
    assert not tables.has_table("alembic_version")
    assert "created_by" not in {column["name"] for column in tables.get_columns("contacts")}


def test_on_postgres_every_table_has_row_level_security():
    settings = db.migration_config()
    settings.output_buffer = io.StringIO()

    command.upgrade(settings, "head", sql=True)

    sql = settings.output_buffer.getvalue()
    created = set(re.findall(r"CREATE TABLE (\w+)", sql))
    secured = set(re.findall(r"ALTER TABLE (\w+) ENABLE ROW LEVEL SECURITY", sql))
    assert created == {*db.metadata.tables, "alembic_version"}
    assert secured == created
