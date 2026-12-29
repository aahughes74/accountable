"""The tables as they were before sign-in."""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None

ID = sa.BigInteger().with_variant(sa.Integer, "sqlite")


def _time(name: str) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), nullable=False)


def _link(column: str, target: str, ondelete: str = "SET NULL", nullable: bool = True) -> sa.Column:
    key = sa.ForeignKey(f"{target}.id", ondelete=ondelete)
    return sa.Column(column, ID, key, nullable=nullable)


def _table(name: str, *columns: sa.Column) -> None:
    op.create_table(
        name, sa.Column("id", ID, primary_key=True), *columns, sqlite_autoincrement=True
    )
    for column in columns:
        if column.foreign_keys:
            op.create_index(f"ix_{name}_{column.name}", name, [column.name])


def _record(name: str, *columns: sa.Column) -> None:
    _table(name, *columns, _time("created_at"), _time("updated_at"))


def upgrade() -> None:
    op.create_table(
        "app_meta",
        sa.Column("key", sa.String, primary_key=True),
        sa.Column("value", sa.String, nullable=False),
    )
    _record(
        "organizations",
        sa.Column("name", sa.String, nullable=False),
        sa.Column("website", sa.String),
        sa.Column("industry", sa.String),
        sa.Column("notes", sa.Text),
    )
    _record(
        "contacts",
        sa.Column("name", sa.String, nullable=False),
        sa.Column("email", sa.String),
        sa.Column("phone", sa.String),
        sa.Column("job_title", sa.String),
        _link("organization_id", "organizations"),
        sa.Column("status", sa.String, nullable=False),
    )
    _record(
        "deals",
        sa.Column("name", sa.String, nullable=False),
        _link("organization_id", "organizations"),
        _link("contact_id", "contacts"),
        sa.Column("stage", sa.String, nullable=False),
        sa.Column("value", sa.BigInteger, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date, nullable=False),
        sa.Column("position", sa.Integer, nullable=False),
    )
    _record(
        "activities",
        sa.Column("type", sa.String, nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        _time("happened_at"),
        _link("contact_id", "contacts"),
        _link("deal_id", "deals"),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("done", sa.Boolean, nullable=False),
    )
    _table(
        "stage_changes",
        _link("deal_id", "deals", ondelete="CASCADE", nullable=False),
        sa.Column("from_stage", sa.String, nullable=False),
        sa.Column("to_stage", sa.String, nullable=False),
        _time("changed_at"),
    )
    # So that Supabase's own data API can't read or change them. The one place raw SQL is allowed
    if op.get_context().dialect.name == "postgresql":
        for table in (
            "alembic_version",
            "app_meta",
            "organizations",
            "contacts",
            "deals",
            "activities",
            "stage_changes",
        ):
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
