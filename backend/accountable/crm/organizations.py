"""Queries and changes for organizations."""

from sqlalchemy import Connection, Select, delete, func, insert, select, update

from accountable import clock, db
from accountable.crm import schemas
from accountable.crm.stages import OPEN_STAGES
from accountable.crm.tables import contacts, deals, organizations


def _query() -> Select:
    contact_count = select(func.count()).where(contacts.c.organization_id == organizations.c.id)
    open_deals = (deals.c.organization_id == organizations.c.id) & deals.c.stage.in_(OPEN_STAGES)
    return select(
        organizations,
        contact_count.scalar_subquery().label("contact_count"),
        select(func.count()).where(open_deals).scalar_subquery().label("open_deal_count"),
        select(func.coalesce(func.sum(deals.c.value), 0))
        .where(open_deals)
        .scalar_subquery()
        .label("open_value"),
    )


def list_all(connection: Connection) -> list[schemas.Organization]:
    query = _query().order_by(func.lower(organizations.c.name), organizations.c.id)
    return [schemas.Organization(**row) for row in connection.execute(query).mappings()]


def get(connection: Connection, organization_id: int) -> schemas.Organization:
    db.fetch(connection, organizations, organization_id, "Organization")
    query = _query().where(organizations.c.id == organization_id)
    return schemas.Organization(**connection.execute(query).mappings().one())


def create(connection: Connection, data: schemas.OrganizationCreate) -> schemas.Organization:
    now = clock.now()
    values = data.model_dump() | {"created_at": now, "updated_at": now}
    result = connection.execute(insert(organizations).values(values))
    return get(connection, result.inserted_primary_key.id)


def edit(
    connection: Connection, organization_id: int, data: schemas.OrganizationPatch
) -> schemas.Organization:
    db.fetch(connection, organizations, organization_id, "Organization")
    values = data.model_dump(exclude_unset=True) | {"updated_at": clock.now()}
    connection.execute(
        update(organizations).where(organizations.c.id == organization_id).values(values)
    )
    return get(connection, organization_id)


def delete_preview(connection: Connection, organization_id: int) -> schemas.OrganizationDeletion:
    organization = db.fetch(connection, organizations, organization_id, "Organization")

    def count(table) -> int:
        query = select(func.count()).where(table.c.organization_id == organization_id)
        return connection.execute(query).scalar_one()

    return schemas.OrganizationDeletion(
        name=organization["name"], contacts=count(contacts), deals=count(deals)
    )


def remove(connection: Connection, organization_id: int) -> None:
    """Contacts and deals are kept: the database blanks their organization."""
    db.fetch(connection, organizations, organization_id, "Organization")
    connection.execute(delete(organizations).where(organizations.c.id == organization_id))
