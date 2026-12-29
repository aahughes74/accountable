"""Activities and stage changes, read with the names of what they link to."""

from sqlalchemy import ColumnElement, Connection, or_, select

from accountable import db, people
from accountable.crm import schemas
from accountable.crm.tables import activities, contacts, deals, stage_changes

Entries = list[schemas.Activity | schemas.StageChange]


def activity_entries(
    connection: Connection, *conditions: ColumnElement[bool], limit: int | None = None
) -> list[schemas.Activity]:
    """Newest first."""
    query = (
        select(
            *people.named_columns(activities),
            activities.c.happened_at.label("at"),
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(activities)
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .where(*conditions)
        .order_by(activities.c.happened_at.desc(), activities.c.id.desc())
        .limit(limit)
    )
    return [schemas.Activity(**row) for row in connection.execute(query).mappings()]


def _stage_entries(
    connection: Connection, *conditions: ColumnElement[bool], limit: int | None = None
) -> list[schemas.StageChange]:
    query = (
        select(
            *people.named_columns(stage_changes),
            stage_changes.c.changed_at.label("at"),
            deals.c.name.label("deal_name"),
            deals.c.contact_id,
            contacts.c.name.label("contact_name"),
        )
        .select_from(stage_changes)
        .join(deals, stage_changes.c.deal_id == deals.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .where(*conditions)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(limit)
    )
    return [schemas.StageChange(**row) for row in connection.execute(query).mappings()]


def _newest_first(entries: Entries) -> Entries:
    return sorted(
        entries,
        key=lambda entry: (entry.at, entry.kind == "stage_change", entry.id),
        reverse=True,
    )


def activity(connection: Connection, activity_id: int) -> schemas.Activity:
    return activity_entries(connection, activities.c.id == activity_id)[0]


def for_deal(connection: Connection, deal_id: int) -> Entries:
    db.fetch(connection, deals, deal_id, "Deal")
    return _newest_first(
        activity_entries(connection, activities.c.deal_id == deal_id)
        + _stage_entries(connection, stage_changes.c.deal_id == deal_id)
    )


def for_contact(connection: Connection, contact_id: int) -> Entries:
    """The contact's own activities, and everything on deals where they are now the main contact."""
    db.fetch(connection, contacts, contact_id, "Contact")
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    return _newest_first(
        activity_entries(
            connection,
            or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)),
        )
        + _stage_entries(connection, deals.c.contact_id == contact_id)
    )


def recent(connection: Connection, count: int) -> Entries:
    entries = activity_entries(connection, limit=count) + _stage_entries(connection, limit=count)
    return _newest_first(entries)[:count]
