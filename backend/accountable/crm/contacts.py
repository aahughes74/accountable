"""Queries and changes for contacts."""

from sqlalchemy import ColumnElement, Connection, Table, delete, func, select, update

from accountable import clock, db, people
from accountable.crm import schemas
from accountable.crm.tables import activities, contacts, deals, organizations
from accountable.errors import InvalidInput

# Built once: putting a query together costs more than running it
_QUERY = (
    select(*people.named_columns(contacts), organizations.c.name.label("organization_name"))
    .select_from(contacts)
    .outerjoin(organizations)
)


def list_all(connection: Connection) -> list[schemas.Contact]:
    query = _QUERY.order_by(func.lower(contacts.c.name), contacts.c.id)
    return [schemas.Contact(**row) for row in connection.execute(query).mappings()]


def get(connection: Connection, contact_id: int) -> schemas.Contact:
    query = _QUERY.where(contacts.c.id == contact_id)
    return schemas.Contact(**db.first(connection, query, "Contact"))


def _check_links(connection: Connection, values: dict) -> None:
    organization_id = values.get("organization_id")
    if organization_id is not None:
        query = select(organizations.c.id).where(organizations.c.id == organization_id)
        if connection.execute(query).first() is None:
            raise InvalidInput({"organization_id": "That organization no longer exists"})


def create(connection: Connection, data: schemas.ContactCreate, person: str) -> schemas.Contact:
    values = data.model_dump()
    _check_links(connection, values)
    now = clock.now()
    stamps = {"created_at": now, "updated_at": now, "created_by": person, "updated_by": person}
    record_id = db.add(connection, contacts, values | stamps)
    return get(connection, record_id)


def edit(
    connection: Connection, contact_id: int, data: schemas.ContactPatch, person: str
) -> schemas.Contact:
    db.fetch(connection, contacts, contact_id, "Contact")
    values = data.model_dump(exclude_unset=True)
    _check_links(connection, values)
    connection.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(values | {"updated_at": clock.now(), "updated_by": person})
    )
    return get(connection, contact_id)


def make_customer(connection: Connection, contact_id: int, person: str) -> None:
    connection.execute(
        update(contacts)
        .where(contacts.c.id == contact_id, contacts.c.status != "customer")
        .values(status="customer", updated_at=clock.now(), updated_by=person)
    )


def delete_preview(connection: Connection, contact_id: int) -> schemas.ContactDeletion:
    contact = db.fetch(connection, contacts, contact_id, "Contact")

    def count(table: Table, *conditions: ColumnElement[bool]) -> int:
        query = select(func.count()).select_from(table).where(table.c.contact_id == contact_id)
        return connection.execute(query.where(*conditions)).scalar_one()

    return schemas.ContactDeletion(
        name=contact["name"],
        deals=count(deals),
        activities_kept=count(activities, activities.c.deal_id.is_not(None)),
        activities_deleted=count(activities, activities.c.deal_id.is_(None)),
    )


def remove(connection: Connection, contact_id: int) -> None:
    """Deals are kept, and so are activities that also belong to a deal."""
    db.fetch(connection, contacts, contact_id, "Contact")
    connection.execute(
        delete(activities).where(
            activities.c.contact_id == contact_id, activities.c.deal_id.is_(None)
        )
    )
    connection.execute(delete(contacts).where(contacts.c.id == contact_id))
