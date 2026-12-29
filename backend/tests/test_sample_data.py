"""The sample data (G4, G5, and the spec's Sample data list). Today is 2026-03-15."""

from collections import Counter
from datetime import date, datetime, timedelta

import large_data
import pytest
from accountable import clock, config, db, seed
from accountable.crm import schemas, timeline
from accountable.crm.stages import OPEN_STAGES, PROBABILITY, STAGES
from accountable.crm.tables import activities, contacts, deals, organizations
from conftest import TODAY, Api, signed_in
from sqlalchemy import delete, select

# The first and last days of a month and a year, and a leap day, as well as an ordinary day
DAYS = [TODAY, "2026-01-01", "2026-12-31", "2026-03-01", "2028-02-29"]


# Building the sample data takes a while, so each day's is built once and copied
_built: dict[str, bytes] = {}


def put_sample_data(day: str, path, monkeypatch) -> None:
    """A database that the app has just filled, as it does a new one."""
    monkeypatch.setenv("ACCOUNTABLE_TODAY", day)
    if day in _built:
        path.write_bytes(_built[day])
        return
    engine = db.open_engine(f"sqlite:///{path.as_posix()}")
    db.migrate(engine)
    seed.add_if_new(engine)
    engine.dispose()
    _built[day] = path.read_bytes()


def in_database(work):
    engine = db.open_engine(config.database_url())
    with db.transaction(engine) as connection:
        result = work(connection)
    engine.dispose()
    return result


@pytest.fixture
def new_app(temporary_database, monkeypatch):
    """The app started on a new database."""
    put_sample_data(TODAY, temporary_database, monkeypatch)
    with signed_in() as client:
        yield Api(client)


@pytest.fixture(params=DAYS)
def on_each_day(request, temporary_database, monkeypatch):
    put_sample_data(request.param, temporary_database, monkeypatch)
    with signed_in() as client:
        yield Api(client), date.fromisoformat(request.param)


def everything(api):
    return {kind: api.get(f"/{kind}") for kind in ("organizations", "contacts", "deals")}


def all_activities():
    """Read straight from the database: a timeline request for every record is too slow."""
    return in_database(timeline.activity_entries)


def month_number(day: date) -> int:
    return day.year * 12 + day.month


def test_a_new_database_has_the_counts_in_the_spec(new_app):
    records = everything(new_app)

    assert len(records["organizations"]) == 24
    assert len(records["contacts"]) == 60
    assert len(records["deals"]) == 70
    assert 140 <= len(all_activities()) <= 160
    assert len({o["industry"] for o in records["organizations"]}) >= 6
    assert all(c["email"].endswith("@example.com") for c in records["contacts"])
    assert len({c["name"] for c in records["contacts"]}) == 60
    assert len({d["name"] for d in records["deals"]}) == 70
    statuses = Counter(c["status"] for c in records["contacts"])
    assert set(statuses) == {"lead", "qualified", "customer"}
    assert min(statuses.values()) >= 10
    assert set(Counter(d["stage"] for d in records["deals"])) == set(STAGES)


def test_restarting_does_not_add_it_again():
    with signed_in() as client:
        before = everything(Api(client))

    with signed_in() as client:
        assert everything(Api(client)) == before


def test_it_does_not_come_back_after_everything_is_deleted(temporary_database, monkeypatch):
    put_sample_data(TODAY, temporary_database, monkeypatch)

    def empty(connection):
        for table in (activities, deals, contacts, organizations):
            connection.execute(delete(table))

    in_database(empty)

    with signed_in() as client:
        assert everything(Api(client)) == {"organizations": [], "contacts": [], "deals": []}


def test_the_past_year_and_the_next_three_months(on_each_day):
    api, today = on_each_day
    deals = api.get("/deals")
    earlier = {month_number(today) - n for n in range(1, 12)}

    for stage in ("won", "lost"):
        closed = {
            month_number(date.fromisoformat(d["close_date"])) for d in deals if d["stage"] == stage
        }
        assert earlier <= closed <= earlier | {month_number(today)}

    open_deals = [d for d in deals if d["stage"] in OPEN_STAGES]
    late = [d for d in open_deals if d["late"]]
    assert len(late) == 4
    for deal in open_deals:
        if not deal["late"]:
            assert today <= date.fromisoformat(deal["close_date"]) <= today + timedelta(days=92)

    dashboard = api.get("/dashboard")
    follow_ups = dashboard["follow_ups"]
    assert dashboard["overdue_follow_ups"] == 5
    upcoming = [f for f in follow_ups if not f["overdue"]]
    assert len(upcoming) == 8
    assert all(date.fromisoformat(f["follow_up_date"]) <= today + timedelta(14) for f in upcoming)
    assert dashboard["won_this_month"] > 0
    assert all(month["deals"] > 0 for month in dashboard["months"])


def test_it_obeys_every_rule(on_each_day):
    api, today = on_each_day
    records = everything(api)
    contacts_by_id = {c["id"]: c for c in records["contacts"]}

    for stage in STAGES:
        cards = [d["position"] for d in records["deals"] if d["stage"] == stage]
        assert sorted(cards) == list(range(len(cards)))

    histories = in_database(
        lambda connection: {
            d["id"]: timeline.for_deal(connection, d["id"]) for d in records["deals"]
        }
    )
    for deal in records["deals"]:
        assert deal["organization_id"]
        history = [
            entry for entry in reversed(histories[deal["id"]]) if entry.kind == "stage_change"
        ]
        # Each change starts where the one before ended, and the last is where the deal is now
        stages = ["new"] + [change.to_stage for change in history]
        assert [change.from_stage for change in history] == stages[:-1]
        assert stages[-1] == deal["stage"]
        assert all(datetime.fromisoformat(deal["created_at"]) <= change.at for change in history)
        if deal["stage"] in ("won", "lost"):
            assert date.fromisoformat(deal["close_date"]) <= today
            assert deal["probability"] == PROBABILITY[deal["stage"]]
        if deal["stage"] == "won":
            assert contacts_by_id[deal["contact_id"]]["status"] == "customer"

    with clock.at(datetime.fromisoformat(f"{today}T23:59:59").astimezone()):
        now = clock.now()
    for entry in all_activities():
        assert entry.at <= now
        assert entry.follow_up_date or not entry.done

    for kind, schema in [
        ("organizations", schemas.OrganizationCreate),
        ("contacts", schemas.ContactCreate),
    ]:
        for record in records[kind]:
            fields = {name: record[name] for name in schema.model_fields}
            assert schema(**fields).model_dump() == fields


def test_it_is_the_same_each_time_apart_from_the_dates(tmp_path, monkeypatch):
    def described(day):
        path = tmp_path / f"{day}.db"
        monkeypatch.setenv("ACCOUNTABLE_DATABASE_URL", f"sqlite:///{path.as_posix()}")
        put_sample_data(day, path, monkeypatch)
        columns = [
            select(deals.c.name, deals.c.value, deals.c.stage, deals.c.probability),
            select(contacts.c.name, contacts.c.email, contacts.c.status),
            select(activities.c.type, activities.c.description, activities.c.contact_id),
        ]
        return in_database(
            lambda connection: [sorted(connection.execute(query).all()) for query in columns]
        )

    assert described("2026-01-01") == described("2027-08-19")


def test_the_seed_command_resets_everything_while_the_app_is_running(new_app):
    new_app.organization("Added by hand")
    deal = new_app.get("/deals")[0]
    new_app.delete(f"/deals/{deal['id']}")

    seed.main()

    records = everything(new_app)
    assert [len(records[kind]) for kind in records] == [24, 60, 70]
    assert "Added by hand" not in [o["name"] for o in records["organizations"]]
    assert deal["name"] in [d["name"] for d in records["deals"]]


def test_the_seed_command_works_on_a_database_that_does_not_exist_yet(temporary_database):
    assert not temporary_database.exists()

    seed.main()

    with signed_in() as client:
        assert len(Api(client).get("/deals")) == 70


def test_the_large_database_has_the_volume_to_test_with():
    large_data.main()

    with signed_in() as client:
        records = everything(Api(client))

    assert [len(records[kind]) for kind in records] == [500, 1000, 500]


def test_the_large_database_is_never_the_apps_own(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DATABASE_URL")
    assert config.database_url().endswith("data/accountable.db")

    with pytest.raises(SystemExit):
        large_data.main()
