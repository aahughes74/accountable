"""Every row of the spec's Deleting table, with preview counts."""

from accountable import config, db
from accountable.crm import tables
from sqlalchemy import func, select


def count(table) -> int:
    engine = db.open_engine(config.database_url())
    with engine.connect() as connection:
        total = connection.execute(select(func.count()).select_from(table)).scalar_one()
    engine.dispose()
    return total


def test_deleting_an_organization_keeps_its_contacts_and_deals(api):
    organization = api.organization()
    other = api.organization("Other")
    contacts = [api.contact(organization_id=organization["id"]) for _ in range(4)]
    deals = [api.deal(organization_id=organization["id"]) for _ in range(2)]
    api.contact(organization_id=other["id"])

    preview = api.get(f"/organizations/{organization['id']}/delete-preview")
    assert preview == {"name": "Northwind Foods", "contacts": 4, "deals": 2}

    api.delete(f"/organizations/{organization['id']}")

    assert api.client.get(f"/api/organizations/{organization['id']}").status_code == 404
    for contact in contacts:
        assert api.get(f"/contacts/{contact['id']}")["organization_id"] is None
    for deal in deals:
        assert api.get(f"/deals/{deal['id']}")["organization_id"] is None
    assert len(api.get("/contacts")) == 5


def test_deleting_a_contact(api):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    also_on_deal = api.activity(deal_id=deal["id"])
    api.activity(contact_id=contact["id"], follow_up_date="2026-03-20")
    api.activity(contact_id=contact["id"])

    preview = api.get(f"/contacts/{contact['id']}/delete-preview")
    assert preview == {
        "name": "Ana Silva",
        "deals": 1,
        "activities_kept": 1,
        "activities_deleted": 2,
    }

    api.delete(f"/contacts/{contact['id']}")

    assert api.get(f"/deals/{deal['id']}")["contact_id"] is None
    assert [e["id"] for e in api.get(f"/deals/{deal['id']}/timeline")] == [also_on_deal["id"]]
    assert count(tables.activities) == 1
    assert api.get("/dashboard")["follow_ups"] == []


def test_deleting_a_deal(api):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"], value=5000)
    api.move(deal, "won")
    also_on_contact = api.activity(deal_id=deal["id"])
    api.edit(f"/deals/{deal['id']}", contact_id=None)
    api.activity(deal_id=deal["id"])

    preview = api.get(f"/deals/{deal['id']}/delete-preview")
    assert preview == {"name": "Renewal", "activities_kept": 1, "activities_deleted": 1}

    api.delete(f"/deals/{deal['id']}")

    timeline = api.get(f"/contacts/{contact['id']}/timeline")
    assert [(e["id"], e["deal_id"]) for e in timeline] == [(also_on_contact["id"], None)]
    assert count(tables.activities) == 1
    assert count(tables.stage_changes) == 0
    dashboard = api.get("/dashboard")
    assert dashboard["won_this_month"] == 0
    assert all(step["value"] == 0 for step in dashboard["funnel"])


def test_deleting_a_deal_closes_the_gap_in_its_column(api):
    organization = api.organization()
    deals = [api.deal(str(n), organization_id=organization["id"]) for n in range(3)]

    api.delete(f"/deals/{deals[1]['id']}")

    assert sorted(d["position"] for d in api.get("/deals")) == [0, 1]


def test_deleting_an_activity_changes_nothing_else(api):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    activity = api.activity(deal_id=deal["id"], follow_up_date="2026-03-20")

    api.delete(f"/activities/{activity['id']}")

    assert api.get("/dashboard")["follow_ups"] == []
    assert api.get(f"/contacts/{contact['id']}")["name"] == "Ana Silva"
    assert api.get(f"/deals/{deal['id']}")["contact_id"] == contact["id"]


def test_missing_records_are_404(client):
    for kind in ("organizations", "contacts", "deals"):
        assert client.get(f"/api/{kind}/99").status_code == 404
        assert client.get(f"/api/{kind}/99/delete-preview").status_code == 404
        assert client.patch(f"/api/{kind}/99", json={}).status_code == 404
        assert client.delete(f"/api/{kind}/99").status_code == 404
    assert client.patch("/api/activities/99", json={}).status_code == 404
    assert client.delete("/api/activities/99").status_code == 404
    assert client.get("/api/contacts/99/timeline").status_code == 404
    assert client.get("/api/deals/99/timeline").status_code == 404
    move = {"stage": "won", "before_id": None}
    assert client.post("/api/deals/99/move", json=move).status_code == 404
