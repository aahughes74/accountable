"""Queries and changes for deals, including stage changes and card order.

A deal's position is its card's place in its column, counted from 0 with no gaps.
"""

from sqlalchemy import Connection, RowMapping, Select, delete, func, insert, select, update

from accountable import clock, db
from accountable.crm import contacts as contact_records
from accountable.crm import schemas, stages
from accountable.crm.tables import activities, contacts, deals, organizations, stage_changes
from accountable.errors import InvalidInput


def _query() -> Select:
    return (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
    )


def _response(row: RowMapping) -> schemas.Deal:
    late = stages.is_late(row["stage"], row["close_date"], clock.today())
    return schemas.Deal(**row, late=late)


def list_all(connection: Connection) -> list[schemas.Deal]:
    query = _query().order_by(deals.c.close_date, func.lower(deals.c.name), deals.c.id)
    return [_response(row) for row in connection.execute(query).mappings()]


def get(connection: Connection, deal_id: int) -> schemas.Deal:
    db.fetch(connection, deals, deal_id, "Deal")
    query = _query().where(deals.c.id == deal_id)
    return _response(connection.execute(query).mappings().one())


def _check_links(connection: Connection, values: dict) -> None:
    errors = {}
    for field, table, what in [
        ("organization_id", organizations, "organization"),
        ("contact_id", contacts, "contact"),
    ]:
        if values.get(field) is not None:
            query = select(table.c.id).where(table.c.id == values[field])
            if connection.execute(query).first() is None:
                errors[field] = f"That {what} no longer exists"
    if errors:
        raise InvalidInput(errors)


def _set(connection: Connection, deal_id: int, values: dict) -> None:
    connection.execute(update(deals).where(deals.c.id == deal_id).values(values))


def _column(connection: Connection, stage: stages.Stage, without: int | None = None) -> list[int]:
    """The ids of a column's cards, top first."""
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [deal_id for deal_id in connection.execute(query).scalars() if deal_id != without]


def _renumber(connection: Connection, order: list[int]) -> None:
    for position, deal_id in enumerate(order):
        connection.execute(
            update(deals)
            .where(deals.c.id == deal_id, deals.c.position != position)
            .values(position=position)
        )


def create(connection: Connection, data: schemas.DealCreate) -> schemas.Deal:
    values = data.model_dump()
    _check_links(connection, values)
    values["probability"], values["close_date"] = stages.settle(
        data.stage,
        clock.today(),
        entering=True,
        probability=data.probability,
        close_date=data.close_date,
    )
    now = clock.now()
    column = _column(connection, data.stage)
    result = connection.execute(
        insert(deals).values(values | {"position": 0, "created_at": now, "updated_at": now})
    )
    deal_id = result.inserted_primary_key.id
    _renumber(connection, [deal_id, *column])
    if data.stage == "won" and data.contact_id is not None:
        contact_records.make_customer(connection, data.contact_id)
    return get(connection, deal_id)


def change_stage(
    connection: Connection,
    deal_id: int,
    stage: stages.Stage,
    probability: int | None = None,
    close_date=None,
) -> None:
    """Moves a deal to a different stage and does everything that follows from it (D1).

    The board and the edit form both come through here. Card order is left to the caller.
    """
    deal = db.fetch(connection, deals, deal_id, "Deal")
    probability, close_date = stages.settle(
        stage,
        clock.today(),
        entering=True,
        probability=probability,
        close_date=close_date,
        old_close_date=deal["close_date"],
    )
    now = clock.now()
    _set(
        connection,
        deal_id,
        {"stage": stage, "probability": probability, "close_date": close_date, "updated_at": now},
    )
    if stage == "won" and deal["contact_id"] is not None:
        contact_records.make_customer(connection, deal["contact_id"])
    connection.execute(
        insert(stage_changes).values(
            deal_id=deal_id, from_stage=deal["stage"], to_stage=stage, changed_at=now
        )
    )


def edit(connection: Connection, deal_id: int, data: schemas.DealPatch) -> schemas.Deal:
    deal = db.fetch(connection, deals, deal_id, "Deal")
    values = data.model_dump(exclude_unset=True)
    _check_links(connection, values)
    stage = values.pop("stage", deal["stage"])
    probability = values.pop("probability", None)
    close_date = values.pop("close_date", None)

    # Saved first, so that winning applies to a main contact chosen in the same edit
    _set(connection, deal_id, values | {"updated_at": clock.now()})

    if stage != deal["stage"]:
        old_column = _column(connection, deal["stage"], without=deal_id)
        new_column = _column(connection, stage)
        change_stage(connection, deal_id, stage, probability, close_date)
        _renumber(connection, old_column)
        _renumber(connection, [deal_id, *new_column])
    elif probability is not None or close_date is not None:
        probability, close_date = stages.settle(
            stage,
            clock.today(),
            entering=False,
            probability=probability,
            close_date=close_date,
            old_probability=deal["probability"],
            old_close_date=deal["close_date"],
        )
        _set(connection, deal_id, {"probability": probability, "close_date": close_date})
    return get(connection, deal_id)


def move(connection: Connection, deal_id: int, data: schemas.DealMove) -> schemas.Deal:
    """Drops a card above another one, or at the bottom of a column."""
    deal = db.fetch(connection, deals, deal_id, "Deal")
    column = _column(connection, data.stage, without=deal_id)
    if data.before_id is None:
        place = len(column)
    elif data.before_id in column:
        place = column.index(data.before_id)
    else:
        raise InvalidInput({"before_id": "That card is no longer in this column"})
    column.insert(place, deal_id)

    if data.stage != deal["stage"]:
        old_column = _column(connection, deal["stage"], without=deal_id)
        change_stage(connection, deal_id, data.stage)
        _renumber(connection, old_column)
    _renumber(connection, column)
    return get(connection, deal_id)


def _activity_count(connection: Connection, deal_id: int, *conditions) -> int:
    query = select(func.count()).where(activities.c.deal_id == deal_id, *conditions)
    return connection.execute(query).scalar_one()


def delete_preview(connection: Connection, deal_id: int) -> schemas.DealDeletion:
    deal = db.fetch(connection, deals, deal_id, "Deal")
    return schemas.DealDeletion(
        name=deal["name"],
        activities_kept=_activity_count(connection, deal_id, activities.c.contact_id.is_not(None)),
        activities_deleted=_activity_count(connection, deal_id, activities.c.contact_id.is_(None)),
    )


def remove(connection: Connection, deal_id: int) -> None:
    """Activities that also belong to a contact are kept. The stage history goes with the deal."""
    deal = db.fetch(connection, deals, deal_id, "Deal")
    connection.execute(
        delete(activities).where(
            activities.c.deal_id == deal_id, activities.c.contact_id.is_(None)
        )
    )
    connection.execute(delete(deals).where(deals.c.id == deal_id))
    _renumber(connection, _column(connection, deal["stage"]))
