"""Changes to activities. Reading them is in timeline.py."""

from sqlalchemy import Connection, delete, select, update

from accountable import clock, db
from accountable.crm import schemas, timeline
from accountable.crm.tables import activities, contacts, deals
from accountable.errors import InvalidInput


def _check(values: dict) -> None:
    if values["happened_at"] > clock.now():
        raise InvalidInput({"happened_at": "This can't be in the future"})
    if values["follow_up_date"] is None:
        values["done"] = False


def create(connection: Connection, data: schemas.ActivityCreate, person: str) -> schemas.Activity:
    values = data.model_dump()
    if data.contact_id is None and data.deal_id is None:
        raise InvalidInput({"contact_id": "Choose a contact or a deal"})
    if data.contact_id is not None:
        query = select(contacts.c.id).where(contacts.c.id == data.contact_id)
        if connection.execute(query).first() is None:
            raise InvalidInput({"contact_id": "That contact no longer exists"})
    if data.deal_id is not None:
        query = select(deals.c.contact_id).where(deals.c.id == data.deal_id)
        deal = connection.execute(query).first()
        if deal is None:
            raise InvalidInput({"deal_id": "That deal no longer exists"})
        # Also linked to the deal's main contact, who keeps the history if the deal is deleted
        if data.contact_id is None:
            values["contact_id"] = deal.contact_id

    now = clock.now()
    values["happened_at"] = data.happened_at or now
    _check(values)
    stamps = {"created_at": now, "updated_at": now, "created_by": person, "updated_by": person}
    activity_id = db.add(connection, activities, values | stamps)
    return timeline.activity(connection, activity_id)


def edit(
    connection: Connection, activity_id: int, data: schemas.ActivityPatch, person: str
) -> schemas.Activity:
    current = db.fetch(connection, activities, activity_id, "Activity")
    fields = ["type", "description", "happened_at", "follow_up_date", "done"]
    values = {field: current[field] for field in fields} | data.model_dump(exclude_unset=True)
    _check(values)
    connection.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(values | {"updated_at": clock.now(), "updated_by": person})
    )
    return timeline.activity(connection, activity_id)


def remove(connection: Connection, activity_id: int) -> None:
    db.fetch(connection, activities, activity_id, "Activity")
    connection.execute(delete(activities).where(activities.c.id == activity_id))
