"""Fills a test database with the volume in G6: 500 organizations, 1,000 contacts, 500 deals.

Run with ACCOUNTABLE_DATABASE_URL set to the database to fill. Everything in it is replaced.
"""

import sys
from collections import Counter
from datetime import timedelta

from accountable import clock, config, db, people, seed
from accountable.crm.stages import PROBABILITY, STAGES, is_open
from accountable.crm.tables import activities, contacts, deals, organizations
from sqlalchemy import delete, insert

ORGANIZATIONS = 500
CONTACTS = 1000
DEALS = 500
ACTIVITIES = 1500


def _add(connection, table, rows: list[dict]) -> None:
    """Straight into the table. Creating them one at a time is too slow for a unit test."""
    stamps = {
        "created_at": clock.now(),
        "updated_at": clock.now(),
        "created_by": people.SAMPLE_DATA,
        "updated_by": people.SAMPLE_DATA,
    }
    connection.execute(insert(table), [row | stamps for row in rows])


def fill(connection) -> None:
    """Fills empty tables, so ids are counted from the first one given out."""
    today = clock.today()
    person = {"id": people.SAMPLE_DATA, "name": people.SAMPLE_DATA_NAME}
    connection.execute(insert(people.people).values(person))
    organization_ids = range(1, ORGANIZATIONS + 1)
    _add(
        connection,
        organizations,
        [
            {
                "id": n + 1,
                "name": f"Organization {n:03}",
                "website": f"https://org{n}.example.com",
                "industry": f"Industry {n % 12}",
            }
            for n in range(ORGANIZATIONS)
        ],
    )
    _add(
        connection,
        contacts,
        [
            {
                "id": n + 1,
                "name": f"Contact {n:04}",
                "email": f"contact{n}@example.com",
                "organization_id": organization_ids[n % ORGANIZATIONS],
                "status": ("lead", "qualified", "customer")[n % 3],
            }
            for n in range(CONTACTS)
        ],
    )
    cards = Counter()
    rows = []
    for n in range(DEALS):
        stage = STAGES[n % len(STAGES)]
        closed = not is_open(stage)
        # Closed deals are spread over the past year, open ones over the next three months
        close_date = today - timedelta(n % 330) if closed else today + timedelta(n % 100 - 5)
        rows.append(
            {
                "id": n + 1,
                "name": f"Deal {n:03}",
                "organization_id": organization_ids[n],
                "contact_id": n + 1,
                "stage": stage,
                "value": 1000 + n * 137 % 90000,
                "probability": PROBABILITY[stage],
                "close_date": close_date,
                "position": cards[stage],
            }
        )
        cards[stage] += 1
    _add(connection, deals, rows)
    _add(
        connection,
        activities,
        [
            {
                "type": ("note", "call", "email")[n % 3],
                "description": f"Activity {n}",
                "happened_at": clock.now() - timedelta(hours=n),
                "contact_id": n % DEALS + 1,
                "deal_id": n % DEALS + 1,
                "follow_up_date": today + timedelta(n % 40 - 10) if n % 10 == 0 else None,
                "done": False,
            }
            for n in range(ACTIVITIES)
        ],
    )


def main() -> None:
    url = config.database_url()
    if db.make_url(url).database == config.DEFAULT_DATABASE.as_posix():
        sys.exit("Set ACCOUNTABLE_DATABASE_URL: this would erase the app's own database.")
    engine = db.open_engine(url)
    db.migrate(engine)
    with db.transaction(engine) as connection:
        for table in reversed(db.metadata.sorted_tables):
            connection.execute(delete(table))
        fill(connection)
        seed.mark_added(connection)  # So that the app doesn't add the sample data as well
    engine.dispose()


if __name__ == "__main__":
    main()
