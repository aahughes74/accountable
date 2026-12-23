"""Timelines for contacts and deals (P5, P6, concern 5)."""


def described(entries):
    return [
        entry["description"] if entry["kind"] == "activity" else entry["to_stage"]
        for entry in entries
    ]


def at(day):
    return f"2026-01-{day:02}T12:00:00Z"


def test_an_activity_on_a_deal_also_belongs_to_its_main_contact(api):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])

    activity = api.activity(deal_id=deal["id"])

    assert activity["contact_id"] == contact["id"]
    assert (activity["contact_name"], activity["deal_name"]) == ("Ana Silva", "Renewal")


def test_newest_first_each_entry_once_with_deal_labels(api):
    contact = api.contact()["id"]
    deal = api.deal(contact_id=contact)
    api.activity(contact_id=contact, description="own", happened_at=at(2))
    api.activity(deal_id=deal["id"], description="both", happened_at=at(3))
    api.activity(contact_id=contact, description="older", happened_at=at(1))
    api.move(deal, "proposal")

    timeline = api.get(f"/contacts/{contact}/timeline")

    assert described(timeline) == ["proposal", "both", "own", "older"]
    assert [entry["deal_name"] for entry in timeline] == ["Renewal", "Renewal", None, None]
    assert described(api.get(f"/deals/{deal['id']}/timeline")) == ["proposal", "both"]


def test_changing_the_main_contact(api):
    old = api.contact("Old")["id"]
    new = api.contact("New")["id"]
    deal = api.deal(contact_id=old)
    api.activity(deal_id=deal["id"], description="before the change", happened_at=at(1))
    api.move(deal, "qualified")
    api.edit(f"/deals/{deal['id']}", contact_id=new)

    # The old contact keeps their own history. The new one sees everything on the deal.
    assert described(api.get(f"/contacts/{old}/timeline")) == ["before the change"]
    assert described(api.get(f"/contacts/{new}/timeline")) == ["qualified", "before the change"]


def test_stage_changes_cannot_be_edited_or_deleted(api):
    deal = api.deal()
    api.move(deal, "qualified")
    change = api.get(f"/deals/{deal['id']}/timeline")[0]

    assert api.client.patch(f"/api/activities/{change['id']}", json={}).status_code == 404
    assert api.client.delete(f"/api/activities/{change['id']}").status_code == 404
    assert len(api.get(f"/deals/{deal['id']}/timeline")) == 1
