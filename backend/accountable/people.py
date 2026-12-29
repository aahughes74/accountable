"""The people who use the app, kept so that records can name who added and changed them."""

from sqlalchemy import Column, ColumnElement, Engine, String, Table, func, insert, select, update

from accountable import db

# Not a Supabase user id, which is a UUID
SAMPLE_DATA = "sample-data"
SAMPLE_DATA_NAME = "Sample data"

people = Table(
    "people",
    db.metadata,
    Column("id", String, primary_key=True),
    Column("name", String),
    Column("email", String),
)


def remember(engine: Engine, person_id: str, name: str | None, email: str | None) -> None:
    """Adds or updates a person's row. Only writes when something is different."""
    query = select(people.c.name, people.c.email).where(people.c.id == person_id)
    with engine.connect() as connection:
        row = connection.execute(query).first()
    if row is not None and tuple(row) == (name, email):
        return
    with db.transaction(engine) as connection:
        values = {"name": name, "email": email}
        if connection.execute(query).first() is None:
            connection.execute(insert(people).values(id=person_id, **values))
        else:
            connection.execute(update(people).where(people.c.id == person_id).values(values))


def _name_of(link: Column) -> ColumnElement[str]:
    name = select(func.coalesce(people.c.name, people.c.email)).where(people.c.id == link)
    return func.coalesce(name.scalar_subquery(), "Unknown").label(link.name)


def named_columns(table: Table) -> list[ColumnElement]:
    """A table's columns, with each link to a person (`*_by`) turned into their name."""
    return [_name_of(column) if column.name.endswith("_by") else column for column in table.c]
