"""Who added and last changed each thing (A6 to A8 and A10)."""

import auth_stand_in
import pytest
from accountable import config, db
from conftest import Api, bearer
from sqlalchemy import update

SAM = "Sam Jones"
ALEX = auth_stand_in.ALEX


@pytest.fixture
def alex(client):
    """The same app, used by a second person."""
    other = type(client)(
        client.app, base_url="http://127.0.0.1", headers=bearer(auth_stand_in.ALEX)
    )
    return Api(other)


def by(record) -> tuple[str, str]:
    return record["created_by"], record["updated_by"]


def test_a_new_record_was_added_and_last_changed_by_whoever_added_it(api):
    contact = api.contact()
    deal = api.deal()
    activity = api.activity(contact_id=contact["id"])
    organization = api.get("/organizations")[0]

    for record in (organization, contact, deal, activity):
        assert by(record) == (SAM, SAM)


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_saving_an_edit_changes_it(api, alex, kind):
    make = {"organizations": api.organization, "contacts": api.contact, "deals": api.deal}
    record = make[kind]()

    edited = alex.edit(f"/{kind}/{record['id']}", name="New name")

    assert by(edited) == (SAM, ALEX)
    assert by(api.get(f"/{kind}/{record['id']}")) == (SAM, ALEX)
    assert by(api.get(f"/{kind}")[0]) == (SAM, ALEX)


def test_moving_a_deal_to_another_stage_changes_it_and_the_move_is_recorded(api, alex):
    deal = api.deal()

    moved = alex.move(deal, "qualified")
    edited = api.edit(f"/deals/{deal['id']}", stage="proposal")

    assert by(moved) == (SAM, ALEX)
    assert by(edited) == (SAM, SAM)
    history = api.get(f"/deals/{deal['id']}/timeline")
    assert [entry["changed_by"] for entry in history] == [SAM, ALEX]
    assert [e["changed_by"] for e in api.get("/dashboard")["recent_activity"]] == [SAM, ALEX]


def test_marking_a_follow_up_done_and_undoing_it_change_it(api, alex):
    activity = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-03-20")
    path = f"/activities/{activity['id']}"

    done = alex.edit(path, done=True)
    undone = api.edit(path, done=False)

    assert by(done) == (SAM, ALEX)
    assert by(undone) == (SAM, SAM)


@pytest.mark.parametrize("how", ["move", "edit", "new deal"])
def test_winning_a_deal_changes_the_contact_it_makes_a_customer(api, alex, how):
    contact = api.contact()
    organization = api.organization()["id"]
    links = {"organization_id": organization, "contact_id": contact["id"]}

    if how == "new deal":
        alex.deal(stage="won", **links)
    elif how == "move":
        alex.move(api.deal(**links), "won")
    else:
        alex.edit(f"/deals/{api.deal(**links)['id']}", stage="won")

    contact = api.get(f"/contacts/{contact['id']}")
    assert contact["status"] == "customer"
    assert by(contact) == (SAM, ALEX)


def test_winning_leaves_a_contact_who_is_already_a_customer_alone(api, alex):
    contact = api.contact(status="customer")

    alex.move(api.deal(contact_id=contact["id"]), "won")

    assert by(api.get(f"/contacts/{contact['id']}")) == (SAM, SAM)


def test_moving_a_card_within_its_column_changes_nobody(api, alex):
    organization = api.organization()["id"]
    first = api.deal("First", organization_id=organization)
    second = api.deal("Second", organization_id=organization)

    alex.move(first, "new", before=second)

    assert [by(deal) for deal in api.get("/deals")] == [(SAM, SAM), (SAM, SAM)]


def test_clearing_links_and_logging_activities_change_nobody(api, alex):
    organization = api.organization()["id"]
    contact = api.contact(organization_id=organization)
    deal = api.deal(organization_id=organization, contact_id=contact["id"])

    alex.activity(contact_id=contact["id"], deal_id=deal["id"])
    alex.delete(f"/organizations/{organization}")

    assert by(api.get(f"/contacts/{contact['id']}")) == (SAM, SAM)
    assert by(api.get(f"/deals/{deal['id']}")) == (SAM, SAM)
    assert by(api.get(f"/deals/{deal['id']}/timeline")[0]) == (ALEX, ALEX)


def test_a_record_with_nobody_recorded_shows_unknown(api):
    api.organization()
    engine = db.open_engine(config.database_url())
    with db.transaction(engine) as connection:
        table = db.metadata.tables["organizations"]
        connection.execute(update(table).values(created_by=None, updated_by=None))
    engine.dispose()

    assert by(api.get("/organizations")[0]) == ("Unknown", "Unknown")


def test_sample_records_are_by_sample_data(temporary_database):
    from conftest import signed_in

    with signed_in() as client:
        api = Api(client)
        for kind in ("organizations", "contacts", "deals"):
            assert {by(record) for record in api.get(f"/{kind}")} == {("Sample data",) * 2}
        recent = api.get("/dashboard")["recent_activity"]

    assert {e.get("changed_by") or e.get("created_by") for e in recent} == {"Sample data"}
