"""The five CRM tables."""

from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
)

from accountable.db import ID, UtcDateTime, metadata
from accountable.people import people


def _person(column: str) -> Column:
    return Column(column, String, ForeignKey(people.c.id))


def _record(name: str, *columns: Column) -> Table:
    # sqlite_autoincrement: the id of a deleted record is never given to a new one
    return Table(
        name,
        metadata,
        Column("id", ID, primary_key=True),
        *columns,
        Column("created_at", UtcDateTime, nullable=False),
        Column("updated_at", UtcDateTime, nullable=False),
        _person("created_by"),
        _person("updated_by"),
        sqlite_autoincrement=True,
    )


def _link(column: str, target: str, ondelete: str = "SET NULL", nullable: bool = True) -> Column:
    return Column(
        column,
        ID,
        ForeignKey(f"{target}.id", ondelete=ondelete),
        nullable=nullable,
        index=True,
    )


organizations = _record(
    "organizations",
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
)

contacts = _record(
    "contacts",
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    _link("organization_id", "organizations"),
    Column("status", String, nullable=False),
)

deals = _record(
    "deals",
    Column("name", String, nullable=False),
    _link("organization_id", "organizations"),
    _link("contact_id", "contacts"),
    Column("stage", String, nullable=False),
    Column("value", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Integer, nullable=False),
)

activities = _record(
    "activities",
    Column("type", String, nullable=False),
    Column("description", Text, nullable=False),
    Column("happened_at", UtcDateTime, nullable=False),
    _link("contact_id", "contacts"),
    _link("deal_id", "deals"),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", ID, primary_key=True),
    _link("deal_id", "deals", ondelete="CASCADE", nullable=False),
    Column("from_stage", String, nullable=False),
    Column("to_stage", String, nullable=False),
    Column("changed_at", UtcDateTime, nullable=False),
    _person("changed_by"),
    sqlite_autoincrement=True,
)
