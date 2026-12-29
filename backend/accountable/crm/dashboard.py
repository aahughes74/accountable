"""Dashboard figures, all worked out from current data."""

from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy import Connection, RowMapping, Table, select

from accountable import clock
from accountable.crm import schemas, stages, timeline
from accountable.crm.tables import (
    activities,
    contacts,
    deals,
    organizations,
    stage_changes,
)

MONTHS_SHOWN = 12
RECENT_SHOWN = 10
FUNNEL_STAGES = (*stages.OPEN_STAGES, "won")
# A stage left this soon, to go straight back, was a card dropped there by mistake
MISTAKE_WINDOW = timedelta(minutes=5)


def _expected_revenue(open_deals: list[RowMapping]) -> int:
    """Value times probability, added up, then rounded to the nearest dollar with halves up."""
    hundredths = sum(deal["value"] * deal["probability"] for deal in open_deals)
    return (hundredths + 50) // 100


def _months(all_deals: list[RowMapping]) -> list[schemas.Month]:
    today = clock.today()
    this_month = today.year * 12 + today.month - 1
    months = {}
    for number in range(this_month - MONTHS_SHOWN + 1, this_month + 1):
        year, month = divmod(number, 12)
        key = f"{year}-{month + 1:02}"
        months[key] = schemas.Month(month=key, revenue=0, deals=0)
    for deal in all_deals:
        month = months.get(f"{deal['close_date']:%Y-%m}")
        if deal["stage"] == "won" and month:
            month.revenue += deal["value"]
            month.deals += 1
    return list(months.values())


def _without_mistakes(history: list[RowMapping]) -> list[RowMapping]:
    """The stage changes, less each wrong drop and the move that put it right."""
    kept: list[RowMapping] = []
    for change in history:
        last = kept[-1] if kept else None
        if (
            last
            and change["to_stage"] == last["from_stage"]
            and change["changed_at"] - last["changed_at"] <= MISTAKE_WINDOW
        ):
            kept.pop()
        else:
            kept.append(change)
    return kept


def _last_open_stage(history: list[RowMapping]) -> stages.Stage:
    for change in reversed(_without_mistakes(history)):
        for stage in (change["to_stage"], change["from_stage"]):
            if stages.is_open(stage):
                return stage
    return "new"


def _funnel(connection: Connection, all_deals: list[RowMapping]) -> list[schemas.FunnelStep]:
    """The value that reached each stage: a deal counts at its stage and every one before it."""
    query = select(stage_changes).order_by(stage_changes.c.changed_at, stage_changes.c.id)
    history = defaultdict(list)
    for change in connection.execute(query).mappings():
        history[change["deal_id"]].append(change)

    totals = [0] * len(FUNNEL_STAGES)
    for deal in all_deals:
        stage = deal["stage"]
        if stage == "lost":
            stage = _last_open_stage(history[deal["id"]])
        for step in range(FUNNEL_STAGES.index(stage) + 1):
            totals[step] += deal["value"]
    return [
        schemas.FunnelStep(stage=stage, value=value)
        for stage, value in zip(FUNNEL_STAGES, totals, strict=True)
    ]


def _organization_names(connection: Connection, table: Table) -> dict[int, str]:
    """The organization of each contact or deal that has one, by the record's id."""
    query = select(table.c.id, organizations.c.name).join(
        organizations, table.c.organization_id == organizations.c.id
    )
    return dict(connection.execute(query).all())


def _due_date(entry: schemas.Activity) -> date:
    if entry.follow_up_date is None:
        raise ValueError(f"Activity {entry.id} has no follow-up date")
    return entry.follow_up_date


def _follow_ups(connection: Connection) -> list[schemas.FollowUp]:
    """Every follow-up not yet done, earliest first, which puts the overdue ones at the top."""
    today = clock.today()
    waiting = timeline.activity_entries(
        connection, activities.c.follow_up_date.is_not(None), activities.c.done.is_(False)
    )
    of_contact = _organization_names(connection, contacts)
    of_deal = _organization_names(connection, deals)
    return [
        schemas.FollowUp(
            **entry.model_dump(),
            organization_name=of_contact.get(entry.contact_id) or of_deal.get(entry.deal_id),
            overdue=_due_date(entry) < today,
            due_today=_due_date(entry) == today,
        )
        for entry in sorted(waiting, key=lambda entry: (_due_date(entry), entry.at, entry.id))
    ]


def figures(connection: Connection) -> schemas.Dashboard:
    all_deals = list(connection.execute(select(deals)).mappings())
    open_deals = [deal for deal in all_deals if stages.is_open(deal["stage"])]
    months = _months(all_deals)
    follow_ups = _follow_ups(connection)

    pipeline = []
    for stage in stages.OPEN_STAGES:
        at_stage = [deal for deal in open_deals if deal["stage"] == stage]
        pipeline.append(
            schemas.StageTotal(
                stage=stage,
                value=sum(deal["value"] for deal in at_stage),
                expected_revenue=_expected_revenue(at_stage),
            )
        )

    return schemas.Dashboard(
        deal_count=len(all_deals),
        open_pipeline=sum(deal["value"] for deal in open_deals),
        expected_revenue=_expected_revenue(open_deals),
        won_this_month=months[-1].revenue,
        open_deals=len(open_deals),
        late_deals=sum(
            stages.is_late(deal["stage"], deal["close_date"], clock.today()) for deal in open_deals
        ),
        overdue_follow_ups=sum(follow_up.overdue for follow_up in follow_ups),
        months=months,
        pipeline=pipeline,
        funnel=_funnel(connection, all_deals),
        follow_ups=follow_ups,
        recent_activity=timeline.recent(connection, RECENT_SHOWN),
    )
