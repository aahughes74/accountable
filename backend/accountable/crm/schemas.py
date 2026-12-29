"""Input checks and response shapes."""

import re
from datetime import date, datetime
from typing import Annotated, Literal, TypeVar

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    HttpUrl,
    StringConstraints,
    TypeAdapter,
    ValidationError,
)

from accountable.crm.stages import Stage

Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


def _trim(value: object) -> object:
    """Trims text, and turns an empty field into no value."""
    return (value.strip() or None) if isinstance(value, str) else value


def _website(value: str | None) -> str | None:
    if value is None:
        return None
    problem = "Enter a web address, such as example.com"
    if not re.match(r"[a-z][a-z0-9+.-]*://", value, re.IGNORECASE):
        # "mailto:someone" has a scheme of its own, "example.com:8080" has a port
        if re.match(r"[a-z][a-z0-9+.-]*:(?!\d)", value, re.IGNORECASE):
            raise ValueError(problem)
        value = f"https://{value}"
    try:
        url = TypeAdapter(HttpUrl).validate_python(value)
    except ValidationError:
        raise ValueError(problem) from None
    if "." not in (url.host or "") or any(character.isspace() for character in value):
        raise ValueError(problem)
    return value


def _not_null(value: object) -> object:
    if value is None:
        raise ValueError("This is required")
    return value


def _without_null(schema: dict) -> None:
    value, _null = schema.pop("anyOf")
    schema.update(value)


T = TypeVar("T")
# For a field of a Patch class that can be left out but not cleared. Defaults aren't validated,
# so only a null that was sent is rejected. The API description leaves null out.
Omittable = Annotated[T | None, BeforeValidator(_not_null), Field(json_schema_extra=_without_null)]

RecordId = Annotated[int, Field(ge=1, le=2**63 - 1)]
RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
OptionalText = Annotated[str | None, BeforeValidator(_trim)]
Email = Annotated[EmailStr | None, BeforeValidator(_trim)]
Website = Annotated[str | None, BeforeValidator(_trim), AfterValidator(_website)]
Money = Annotated[int, Field(ge=0, le=1_000_000_000_000)]
Percent = Annotated[int, Field(ge=0, le=100)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


# In the Patch classes a field left out is not changed.


class OrganizationCreate(Input):
    name: RequiredText
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationPatch(Input):
    name: Omittable[RequiredText] = None
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class ContactCreate(Input):
    name: RequiredText
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: RecordId | None = None
    status: Status = "lead"


class ContactPatch(Input):
    name: Omittable[RequiredText] = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: RecordId | None = None
    status: Omittable[Status] = None


class DealCreate(Input):
    name: RequiredText
    organization_id: RecordId
    contact_id: RecordId | None = None
    stage: Stage = "new"
    value: Money
    probability: Percent | None = None
    close_date: date | None = None


class DealPatch(Input):
    name: Omittable[RequiredText] = None
    # Blank only after its organization is deleted: it can be changed, not removed
    organization_id: Omittable[RecordId] = None
    contact_id: RecordId | None = None
    stage: Omittable[Stage] = None
    value: Omittable[Money] = None
    probability: Omittable[Percent] = None
    close_date: Omittable[date] = None


class DealMove(Input):
    stage: Stage
    before_id: RecordId | None = None


class ActivityCreate(Input):
    type: ActivityType
    description: RequiredText
    happened_at: AwareDatetime | None = None
    contact_id: RecordId | None = None
    deal_id: RecordId | None = None
    follow_up_date: date | None = None
    done: bool = False


class ActivityPatch(Input):
    type: Omittable[ActivityType] = None
    description: Omittable[RequiredText] = None
    happened_at: Omittable[AwareDatetime] = None
    follow_up_date: date | None = None
    done: Omittable[bool] = None


class Record(BaseModel):
    id: int
    created_at: datetime
    updated_at: datetime
    # The people's names, which no request can set
    created_by: str
    updated_by: str


class Organization(Record):
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value: int


class Contact(Record):
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status


class Deal(Record):
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value: int
    probability: int
    close_date: date
    position: int
    late: bool


class Entry(BaseModel):
    """What activities and stage changes share in a timeline."""

    id: int
    at: datetime
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None


class Activity(Entry):
    kind: Literal["activity"] = "activity"
    type: ActivityType
    description: str
    follow_up_date: date | None
    done: bool
    created_by: str
    updated_by: str


class StageChange(Entry):
    kind: Literal["stage_change"] = "stage_change"
    from_stage: Stage
    to_stage: Stage
    changed_by: str


class FollowUp(Activity):
    organization_name: str | None
    overdue: bool
    due_today: bool


class OrganizationDeletion(BaseModel):
    name: str
    contacts: int
    deals: int


class ContactDeletion(BaseModel):
    name: str
    deals: int
    activities_kept: int
    activities_deleted: int


class DealDeletion(BaseModel):
    name: str
    activities_kept: int
    activities_deleted: int


class Month(BaseModel):
    month: str
    revenue: int
    deals: int


class StageTotal(BaseModel):
    stage: Stage
    value: int
    expected_revenue: int


class FunnelStep(BaseModel):
    stage: Stage
    value: int


class Dashboard(BaseModel):
    deal_count: int
    open_pipeline: int
    expected_revenue: int
    won_this_month: int
    open_deals: int
    late_deals: int
    overdue_follow_ups: int
    months: list[Month]
    pipeline: list[StageTotal]
    funnel: list[FunnelStep]
    follow_ups: list[FollowUp]
    recent_activity: list[Activity | StageChange]
