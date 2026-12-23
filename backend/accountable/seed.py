"""Adds the sample data to a new database, and resets it for `npm run seed`."""

from sqlalchemy import Connection, Engine, delete, insert, select

from accountable import config, db
from accountable.crm import sample_data

MARKER = "sample_data_added"


def mark_added(connection: Connection) -> None:
    connection.execute(insert(db.app_meta).values(key=MARKER, value="yes"))


def add_if_new(engine: Engine) -> None:
    """Only a database that never had the sample data gets it, even if it is empty now."""
    with db.transaction(engine) as connection:
        query = select(db.app_meta).where(db.app_meta.c.key == MARKER)
        if connection.execute(query).first() is None:
            sample_data.add(connection)
            mark_added(connection)


def reset(engine: Engine) -> None:
    """Replaces everything in one transaction, so it works while the app is running."""
    db.metadata.create_all(engine)
    with db.transaction(engine) as connection:
        for table in reversed(db.metadata.sorted_tables):
            connection.execute(delete(table))
        sample_data.add(connection)
        mark_added(connection)


def main() -> None:
    engine = db.open_engine(config.database_url())
    reset(engine)
    engine.dispose()
    print("The sample data is back. Refresh the browser to see it.")


if __name__ == "__main__":
    main()
