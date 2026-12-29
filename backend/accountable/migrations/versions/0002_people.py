"""People, and who added and last changed each thing."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"

LINKS = {
    "organizations": ("created_by", "updated_by"),
    "contacts": ("created_by", "updated_by"),
    "deals": ("created_by", "updated_by"),
    "activities": ("created_by", "updated_by"),
    "stage_changes": ("changed_by",),
}


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("name", sa.String),
        sa.Column("email", sa.String),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE people ENABLE ROW LEVEL SECURITY")
    for table, columns in LINKS.items():
        for column in columns:
            # inline_references: SQLite adds the column in place, without rebuilding the table,
            # which keeps the links and the id counter as they are
            op.add_column(
                table,
                sa.Column(column, sa.String, sa.ForeignKey("people.id")),
                inline_references=True,
            )
