"""Where cards land in their columns (B2, B3, B6)."""

import pytest


@pytest.fixture
def add(api):
    organization = api.organization()["id"]
    return lambda name, **fields: api.deal(name, organization_id=organization, **fields)


def column(api, stage):
    cards = sorted(
        (d for d in api.get("/deals") if d["stage"] == stage), key=lambda d: d["position"]
    )
    assert [card["position"] for card in cards] == list(range(len(cards))), "gaps in the column"
    return [card["name"] for card in cards]


def test_new_deals_go_to_the_top(api, add):
    add("A")
    add("B")

    assert column(api, "new") == ["B", "A"]


@pytest.mark.parametrize(
    ("above", "expected"), [("C", "ACB"), ("B", "CAB"), (None, "CBA")], ids=["top", "middle", "end"]
)
def test_moving_within_a_column(api, add, above, expected):
    cards = {name: add(name) for name in "ABC"}  # shown as C, B, A
    moved = cards["A"]

    api.move(moved, "new", before=cards.get(above))

    assert column(api, "new") == list(expected)


@pytest.mark.parametrize(
    ("above", "expected"), [("B", "XBA"), ("A", "BXA"), (None, "BAX")], ids=["top", "middle", "end"]
)
def test_moving_to_another_column(api, add, above, expected):
    cards = {name: add(name, stage="proposal") for name in "AB"}
    other = add("Y")
    moved = add("X")

    api.move(moved, "proposal", before=cards.get(above))

    assert column(api, "proposal") == list(expected)
    assert column(api, "new") == [other["name"]]


def test_dropping_in_an_empty_column(api, add):
    add("A")
    moved = add("B")

    api.move(moved, "won")

    assert column(api, "won") == ["B"]
    assert column(api, "new") == ["A"]


def test_a_stage_changed_in_the_form_goes_to_the_top(api, add):
    add("A", stage="qualified")
    moved = add("B")
    add("C")
    add("D", stage="qualified")

    api.edit(f"/deals/{moved['id']}", stage="qualified")

    assert column(api, "qualified") == ["B", "D", "A"]
    assert column(api, "new") == ["C"]


def test_an_edit_that_keeps_the_stage_keeps_the_place(api, add):
    first = add("A")
    add("B")

    api.edit(f"/deals/{first['id']}", value=5, stage="new")

    assert column(api, "new") == ["B", "A"]


def test_moving_above_a_card_from_another_column_is_refused(api, add):
    moved = add("A")
    elsewhere = add("B", stage="proposal")

    body = {"stage": "qualified", "before_id": elsewhere["id"]}
    assert "before_id" in api.errors("POST", f"/deals/{moved['id']}/move", **body)
    assert api.get(f"/deals/{moved['id']}")["stage"] == "new"
