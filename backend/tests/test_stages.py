"""Stage rules D1 to D7, from both the board and the edit form."""

import pytest
from conftest import TODAY

OPEN = [("new", 10), ("qualified", 25), ("proposal", 50), ("negotiation", 75)]


def change(api, how, deal, stage):
    if how == "board":
        return api.move(deal, stage)
    return api.edit(f"/deals/{deal['id']}", stage=stage)


def stage_entries(api, deal):
    timeline = api.get(f"/deals/{deal['id']}/timeline")
    return [(e["from_stage"], e["to_stage"]) for e in timeline if e["kind"] == "stage_change"]


@pytest.fixture(params=["board", "form"])
def how(request):
    return request.param


@pytest.mark.parametrize(("stage", "probability"), OPEN[1:])
def test_a_deal_takes_the_new_stages_probability(api, how, stage, probability):
    deal = api.deal(close_date="2026-05-01")

    changed = change(api, how, deal, stage)

    assert changed["stage"] == stage
    assert changed["probability"] == probability
    assert changed["close_date"] == "2026-05-01"
    assert stage_entries(api, deal) == [("new", stage)]


@pytest.mark.parametrize(("stage", "probability"), [("won", 100), ("lost", 0)])
def test_closing_sets_the_close_date_to_today(api, how, stage, probability):
    deal = api.deal(close_date="2026-05-01")

    changed = change(api, how, deal, stage)

    assert changed["probability"] == probability
    assert changed["close_date"] == TODAY


def test_winning_makes_the_main_contact_a_customer(api, how):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])

    change(api, how, deal, "won")

    assert api.get(f"/contacts/{contact['id']}")["status"] == "customer"


def test_losing_leaves_the_contacts_status(api, how):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])

    change(api, how, deal, "lost")

    assert api.get(f"/contacts/{contact['id']}")["status"] == "lead"


def test_a_contact_chosen_while_winning_becomes_the_customer(api):
    before = api.contact("Before")
    after = api.contact("After")
    deal = api.deal(contact_id=before["id"])

    api.edit(f"/deals/{deal['id']}", stage="won", contact_id=after["id"])

    assert api.get(f"/contacts/{before['id']}")["status"] == "lead"
    assert api.get(f"/contacts/{after['id']}")["status"] == "customer"


def test_a_probability_set_by_hand_lasts_until_the_stage_changes(api, how):
    deal = api.deal()
    assert api.edit(f"/deals/{deal['id']}", probability=40)["probability"] == 40
    assert api.edit(f"/deals/{deal['id']}", name="Renamed", stage="new")["probability"] == 40

    assert change(api, how, deal, "qualified")["probability"] == 25


def test_the_form_can_send_probability_and_close_date_with_a_stage(api):
    deal = api.deal()

    changed = api.edit(
        f"/deals/{deal['id']}", stage="proposal", probability=65, close_date="2026-06-30"
    )

    assert (changed["probability"], changed["close_date"]) == (65, "2026-06-30")


@pytest.mark.parametrize(("stage", "probability"), [("won", 100), ("lost", 0)])
def test_probability_is_fixed_for_closed_deals(api, stage, probability):
    deal = api.deal(stage=stage, probability=55)

    assert deal["probability"] == probability
    assert api.edit(f"/deals/{deal['id']}", probability=55)["probability"] == probability


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_creating_a_closed_deal(api, stage):
    contact = api.contact()

    deal = api.deal(stage=stage, contact_id=contact["id"])

    assert deal["close_date"] == TODAY
    assert stage_entries(api, deal) == []
    status = api.get(f"/contacts/{contact['id']}")["status"]
    assert status == ("customer" if stage == "won" else "lead")


def test_a_new_open_deal_has_defaults(api):
    deal = api.deal()

    assert deal["stage"] == "new"
    assert deal["probability"] == 10
    assert deal["close_date"] == "2026-04-14"  # 30 days ahead


def test_a_closed_deals_close_date_can_be_edited_but_not_into_the_future(api):
    deal = api.deal(stage="won")

    assert api.edit(f"/deals/{deal['id']}", close_date="2026-01-31")["close_date"] == "2026-01-31"

    errors = api.errors("PATCH", f"/deals/{deal['id']}", close_date="2026-03-16")
    assert "close_date" in errors


def test_a_closed_deal_cannot_be_created_or_closed_in_the_future(api):
    organization = api.organization()
    errors = api.errors(
        "POST",
        "/deals",
        name="Renewal",
        organization_id=organization["id"],
        value=1,
        stage="won",
        close_date="2026-03-16",
    )
    assert "close_date" in errors

    deal = api.deal()
    errors = api.errors("PATCH", f"/deals/{deal['id']}", stage="lost", close_date="2026-03-16")
    assert "close_date" in errors
    assert api.get(f"/deals/{deal['id']}")["stage"] == "new"
    assert stage_entries(api, deal) == []


def test_reopening_keeps_the_close_date_and_the_contacts_status(api, how):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    change(api, how, deal, "won")
    api.edit(f"/deals/{deal['id']}", close_date="2026-02-01")

    reopened = change(api, how, deal, "negotiation")

    assert (reopened["close_date"], reopened["probability"]) == ("2026-02-01", 75)
    assert reopened["late"] is True
    assert api.get(f"/contacts/{contact['id']}")["status"] == "customer"
    assert stage_entries(api, deal) == [("won", "negotiation"), ("new", "won")]


def test_moving_within_a_column_changes_nothing_else(api):
    organization = api.organization()
    first = api.deal("First", organization_id=organization["id"])
    second = api.deal("Second", organization_id=organization["id"])
    api.edit(f"/deals/{first['id']}", probability=40)
    before = api.get(f"/deals/{first['id']}")

    after = api.move(first, "new", before=second)

    assert {**after, "position": 0} == {**before, "position": 0}
    assert stage_entries(api, first) == []


@pytest.mark.parametrize(
    ("close_date", "stage", "late"),
    [
        ("2026-03-14", "new", True),
        ("2026-03-15", "new", False),
        ("2026-03-14", "won", False),
        ("2026-03-14", "lost", False),
    ],
)
def test_late_deals(api, close_date, stage, late):
    deal = api.deal(stage=stage, close_date=close_date)

    assert deal["late"] is late


def test_late_across_the_end_of_a_year(api, monkeypatch):
    deal = api.deal(close_date="2025-12-31")
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2025-12-31")
    assert api.get(f"/deals/{deal['id']}")["late"] is False

    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-01-01")
    assert api.get(f"/deals/{deal['id']}")["late"] is True
