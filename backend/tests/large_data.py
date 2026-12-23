"""Fills a test database with the volume in G6: 500 organizations, 1,000 contacts, 500 deals.

Run with ACCOUNTABLE_DATABASE_URL set to the database to fill. Everything in it is replaced.
"""

import sys
from datetime import timedelta

from sqlalchemy import delete

from accountable import clock, config, db, seed
from accountable.crm import activities, contacts, deals, organizations, schemas
from accountable.crm.stages import STAGES

ORGANIZATIONS = 500
CONTACTS = 1000
DEALS = 500
ACTIVITIES = 1500


def fill(connection) -> None:
    today = clock.today()
    organization_ids = [
        organizations.create(
            connection,
            schemas.OrganizationCreate(
                name=f"Organization {n:03}",
                website=f"org{n}.example.com",
                industry=f"Industry {n % 12}",
            ),
        ).id
        for n in range(ORGANIZATIONS)
    ]
    contact_ids = [
        contacts.create(
            connection,
            schemas.ContactCreate(
                name=f"Contact {n:04}",
                email=f"contact{n}@example.com",
                organization_id=organization_ids[n % ORGANIZATIONS],
                status=("lead", "qualified", "customer")[n % 3],
            ),
        ).id
        for n in range(CONTACTS)
    ]
    deal_ids = []
    for n in range(DEALS):
        stage = STAGES[n % len(STAGES)]
        # Closed deals are spread over the past year, open ones over the next three months
        close_date = today - timedelta(n % 330) if stage in ("won", "lost") else None
        data = schemas.DealCreate(
            name=f"Deal {n:03}",
            organization_id=organization_ids[n],
            contact_id=contact_ids[n],
            stage=stage,
            value=1000 + n * 137 % 90000,
            close_date=close_date or today + timedelta(n % 100 - 5),
        )
        deal_ids.append(deals.create(connection, data).id)
    for n in range(ACTIVITIES):
        data = schemas.ActivityCreate(
            type=("note", "call", "email")[n % 3],
            description=f"Activity {n}",
            happened_at=clock.now() - timedelta(hours=n),
            deal_id=deal_ids[n % DEALS],
            follow_up_date=today + timedelta(n % 40 - 10) if n % 10 == 0 else None,
        )
        activities.create(connection, data)


def main() -> None:
    url = config.database_url()
    if db.make_url(url).database == config.DEFAULT_DATABASE.as_posix():
        sys.exit("Set ACCOUNTABLE_DATABASE_URL: this would erase the app's own database.")
    engine = db.open_engine(url)
    db.metadata.create_all(engine)
    with db.transaction(engine) as connection:
        for table in reversed(db.metadata.sorted_tables):
            connection.execute(delete(table))
        fill(connection)
        seed.mark_added(connection)  # So that the app doesn't add the sample data as well
    engine.dispose()


if __name__ == "__main__":
    main()
