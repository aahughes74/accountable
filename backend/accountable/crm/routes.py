"""The API addresses of the CRM."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path
from sqlalchemy import Connection

from accountable import db
from accountable.crm import (
    activities,
    contacts,
    dashboard,
    deals,
    organizations,
    schemas,
    timeline,
)

router = APIRouter(prefix="/api")

# scope="function" saves a change before the answer is sent, so a following request sees it
Read = Annotated[Connection, Depends(db.reading, scope="function")]
Write = Annotated[Connection, Depends(db.writing, scope="function")]
Id = Annotated[int, Path(ge=1, le=2**63 - 1)]


@router.get("/organizations")
def list_organizations(connection: Read) -> list[schemas.Organization]:
    return organizations.list_all(connection)


@router.post("/organizations", status_code=201)
def add_organization(
    data: schemas.OrganizationCreate, connection: Write
) -> schemas.Organization:
    return organizations.create(connection, data)


@router.get("/organizations/{record_id}")
def open_organization(record_id: Id, connection: Read) -> schemas.Organization:
    return organizations.get(connection, record_id)


@router.patch("/organizations/{record_id}")
def edit_organization(
    record_id: Id, data: schemas.OrganizationPatch, connection: Write
) -> schemas.Organization:
    return organizations.edit(connection, record_id, data)


@router.get("/organizations/{record_id}/delete-preview")
def preview_organization_deletion(
    record_id: Id, connection: Read
) -> schemas.OrganizationDeletion:
    return organizations.delete_preview(connection, record_id)


@router.delete("/organizations/{record_id}", status_code=204)
def delete_organization(record_id: Id, connection: Write) -> None:
    organizations.remove(connection, record_id)


@router.get("/contacts")
def list_contacts(connection: Read) -> list[schemas.Contact]:
    return contacts.list_all(connection)


@router.post("/contacts", status_code=201)
def add_contact(data: schemas.ContactCreate, connection: Write) -> schemas.Contact:
    return contacts.create(connection, data)


@router.get("/contacts/{record_id}")
def open_contact(record_id: Id, connection: Read) -> schemas.Contact:
    return contacts.get(connection, record_id)


@router.patch("/contacts/{record_id}")
def edit_contact(
    record_id: Id, data: schemas.ContactPatch, connection: Write
) -> schemas.Contact:
    return contacts.edit(connection, record_id, data)


@router.get("/contacts/{record_id}/delete-preview")
def preview_contact_deletion(record_id: Id, connection: Read) -> schemas.ContactDeletion:
    return contacts.delete_preview(connection, record_id)


@router.delete("/contacts/{record_id}", status_code=204)
def delete_contact(record_id: Id, connection: Write) -> None:
    contacts.remove(connection, record_id)


@router.get("/contacts/{record_id}/timeline")
def contact_timeline(
    record_id: Id, connection: Read
) -> list[schemas.Activity | schemas.StageChange]:
    return timeline.for_contact(connection, record_id)


@router.get("/deals")
def list_deals(connection: Read) -> list[schemas.Deal]:
    return deals.list_all(connection)


@router.post("/deals", status_code=201)
def add_deal(data: schemas.DealCreate, connection: Write) -> schemas.Deal:
    return deals.create(connection, data)


@router.get("/deals/{record_id}")
def open_deal(record_id: Id, connection: Read) -> schemas.Deal:
    return deals.get(connection, record_id)


@router.patch("/deals/{record_id}")
def edit_deal(record_id: Id, data: schemas.DealPatch, connection: Write) -> schemas.Deal:
    return deals.edit(connection, record_id, data)


@router.post("/deals/{record_id}/move")
def move_deal(record_id: Id, data: schemas.DealMove, connection: Write) -> schemas.Deal:
    return deals.move(connection, record_id, data)


@router.get("/deals/{record_id}/delete-preview")
def preview_deal_deletion(record_id: Id, connection: Read) -> schemas.DealDeletion:
    return deals.delete_preview(connection, record_id)


@router.delete("/deals/{record_id}", status_code=204)
def delete_deal(record_id: Id, connection: Write) -> None:
    deals.remove(connection, record_id)


@router.get("/deals/{record_id}/timeline")
def deal_timeline(record_id: Id, connection: Read) -> list[schemas.Activity | schemas.StageChange]:
    return timeline.for_deal(connection, record_id)


@router.post("/activities", status_code=201)
def add_activity(data: schemas.ActivityCreate, connection: Write) -> schemas.Activity:
    return activities.create(connection, data)


@router.patch("/activities/{record_id}")
def edit_activity(
    record_id: Id, data: schemas.ActivityPatch, connection: Write
) -> schemas.Activity:
    return activities.edit(connection, record_id, data)


@router.delete("/activities/{record_id}", status_code=204)
def delete_activity(record_id: Id, connection: Write) -> None:
    activities.remove(connection, record_id)


@router.get("/dashboard")
def show_dashboard(connection: Read) -> schemas.Dashboard:
    return dashboard.figures(connection)
