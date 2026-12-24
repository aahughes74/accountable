"""Adding, editing and checking each kind of record (R1, R3, R5)."""

import pytest


def test_add_open_list_and_edit_each_kind(api):
    organization = api.organization(industry="Food", notes="  Met at the fair  ")
    contact = api.contact(organization_id=organization["id"], email="ana@example.com")
    deal = api.deal(organization_id=organization["id"], contact_id=contact["id"], value=2500)

    assert organization["notes"] == "Met at the fair"
    assert contact["status"] == "lead"
    assert contact["organization_name"] == "Northwind Foods"
    assert (deal["organization_name"], deal["contact_name"]) == ("Northwind Foods", "Ana Silva")

    for kind, record in [("organizations", organization), ("contacts", contact), ("deals", deal)]:
        edited = api.edit(f"/{kind}/{record['id']}", name="  New name ")
        assert edited["name"] == "New name"
        assert api.get(f"/{kind}/{record['id']}")["name"] == "New name"
        assert [r["id"] for r in api.get(f"/{kind}")] == [record["id"]]


def test_an_organizations_counts_cover_open_deals_only(api):
    organization = api.organization()["id"]
    api.contact(organization_id=organization)
    api.deal(organization_id=organization, value=100)
    api.deal(organization_id=organization, value=900, stage="won")

    listed = api.get("/organizations")[0]

    assert listed["contact_count"] == 1
    assert (listed["open_deal_count"], listed["open_value"]) == (1, 100)


def test_a_field_left_out_of_an_edit_is_kept_and_a_blank_one_is_cleared(api):
    contact = api.contact(email="ana@example.com", phone="555 0100")

    edited = api.edit(f"/contacts/{contact['id']}", phone="  ")

    assert (edited["email"], edited["phone"]) == ("ana@example.com", None)


@pytest.mark.parametrize(
    ("kind", "body", "fields"),
    [
        ("organizations", {}, {"name"}),
        ("organizations", {"name": "   "}, {"name"}),
        ("contacts", {}, {"name"}),
        ("contacts", {"name": "A", "status": "vip"}, {"status"}),
        ("deals", {}, {"name", "organization_id", "value"}),
        ("activities", {}, {"type", "description"}),
    ],
)
def test_required_fields(api, kind, body, fields):
    assert set(api.errors("POST", f"/{kind}", **body)) == fields


@pytest.mark.parametrize(
    ("kind", "field"),
    [
        ("organizations", "name"),
        ("contacts", "name"),
        ("contacts", "status"),
        ("deals", "name"),
        ("deals", "organization_id"),
        ("deals", "stage"),
        ("deals", "value"),
        ("deals", "probability"),
        ("deals", "close_date"),
        ("activities", "type"),
        ("activities", "description"),
        ("activities", "happened_at"),
        ("activities", "done"),
    ],
)
def test_a_required_field_cannot_be_cleared(api, kind, field):
    # The body is checked before the record is looked up, so none needs to exist
    errors = api.errors("PATCH", f"/{kind}/1", **{field: None})

    assert errors == {field: "This is required"}


@pytest.mark.parametrize("email", ["ana", "ana@", "@example.com", "ana example@example.com"])
def test_email_must_look_like_an_email_address(api, email):
    assert "email" in api.errors("POST", "/contacts", name="Ana", email=email)


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("example.com", "https://example.com"),
        ("  www.example.com/about ", "https://www.example.com/about"),
        ("example.com:8080", "https://example.com:8080"),
        ("http://example.com", "http://example.com"),
        ("https://example.com", "https://example.com"),
        # An address inside the query is not the address's own scheme
        ("example.com/?next=https://other.com", "https://example.com/?next=https://other.com"),
        ("example.com:8080/a://b", "https://example.com:8080/a://b"),
        ("HTTP://example.com", "HTTP://example.com"),
        ("", None),
    ],
)
def test_websites(api, typed, saved):
    assert api.organization(website=typed)["website"] == saved


@pytest.mark.parametrize(
    "typed",
    ["ftp://example.com", "javascript:alert(1)", "mailto:a@example.com", "not a website", "n/a"],
)
def test_other_web_addresses_are_refused(api, typed):
    assert "website" in api.errors("POST", "/organizations", name="A", website=typed)


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("value", -1),
        ("value", 10.5),
        ("value", 10**30),
        ("probability", -1),
        ("probability", 101),
        ("close_date", "2026-02-30"),
        ("stage", "maybe"),
    ],
)
def test_deal_numbers_and_dates(api, field, value):
    deal = api.deal()

    assert field in api.errors("PATCH", f"/deals/{deal['id']}", **{field: value})


def test_links_must_exist(api):
    deal = api.deal()

    assert "organization_id" in api.errors("POST", "/contacts", name="A", organization_id=99)
    assert "contact_id" in api.errors("PATCH", f"/deals/{deal['id']}", contact_id=99)
    assert "deal_id" in api.errors("POST", "/activities", type="note", description="x", deal_id=99)


def test_duplicate_names_are_accepted(api):
    assert api.organization("Same")["id"] != api.organization("Same")["id"]


def test_the_id_of_a_deleted_record_is_not_used_again(api):
    first = api.organization()
    api.delete(f"/organizations/{first['id']}")

    assert api.organization()["id"] > first["id"]


def test_a_deal_left_without_an_organization_can_still_be_saved(api):
    deal = api.deal()
    api.delete(f"/organizations/{deal['organization_id']}")

    assert api.edit(f"/deals/{deal['id']}", name="Still here")["organization_id"] is None
    assert api.move(deal, "qualified")["organization_id"] is None
    replacement = api.organization("Replacement")["id"]
    edited = api.edit(f"/deals/{deal['id']}", organization_id=replacement)
    assert edited["organization_id"] == replacement

    errors = api.errors("PATCH", f"/deals/{deal['id']}", organization_id=None)
    assert "organization_id" in errors


def test_an_activity_needs_a_contact_or_a_deal(api):
    assert "contact_id" in api.errors("POST", "/activities", type="note", description="x")


def test_an_activity_cannot_be_in_the_future(api):
    contact = api.contact()["id"]
    later = "2026-03-17T09:00:00Z"

    errors = api.errors(
        "POST", "/activities", type="call", description="x", contact_id=contact, happened_at=later
    )
    assert "happened_at" in errors

    activity = api.activity(contact_id=contact)
    assert "happened_at" in api.errors("PATCH", f"/activities/{activity['id']}", happened_at=later)


def test_a_time_needs_a_time_zone_and_is_returned_in_utc(api):
    contact = api.contact()["id"]

    activity = api.activity(contact_id=contact, happened_at="2026-03-01T09:30:00+02:00")
    assert activity["at"] == "2026-03-01T07:30:00Z"

    errors = api.errors(
        "POST",
        "/activities",
        type="note",
        description="x",
        contact_id=contact,
        happened_at="2026-03-01T09:30:00",
    )
    assert "happened_at" in errors


def test_done_applies_only_with_a_follow_up_date(api):
    contact = api.contact()["id"]
    assert api.activity(contact_id=contact, done=True)["done"] is False

    activity = api.activity(contact_id=contact, follow_up_date="2026-03-20")
    path = f"/activities/{activity['id']}"
    assert api.edit(path, done=True)["done"] is True

    cleared = api.edit(path, follow_up_date=None)
    assert (cleared["follow_up_date"], cleared["done"]) == (None, False)
