"""Every dashboard figure, from a small set of deals worked out by hand. Today is 2026-03-15."""

from datetime import UTC, datetime, timedelta

import pytest
from accountable import clock


@pytest.fixture
def pipeline(api):
    organization = api.organization()["id"]

    def deal(name, value, **fields):
        return api.deal(name, value=value, organization_id=organization, **fields)

    deal("A", 1000, close_date="2026-04-01")
    deal("B", 2000, stage="qualified", close_date="2026-03-14")  # late
    deal("C", 3000, stage="proposal", probability=33, close_date="2026-03-15")  # due today
    deal("D", 4001, stage="negotiation", close_date="2026-05-01")
    deal("E", 5000, stage="won", close_date="2026-03-02")
    deal("F", 700, stage="won", close_date="2025-04-30")  # oldest month shown
    deal("G", 900, stage="won", close_date="2025-03-31")  # too old for the charts
    api.move(deal("H", 600, stage="proposal"), "lost")  # reached Proposal
    deal("I", 80, stage="lost")  # created as Lost: reached New
    wrong = deal("J", 10000)  # dropped on the wrong stage and put back
    api.move(wrong, "negotiation")
    api.move(wrong, "new")
    reopened = deal("K", 300, stage="proposal")
    api.move(reopened, "lost")
    api.move(reopened, "qualified")
    return api.get("/dashboard")


def test_key_figures(pipeline):
    assert pipeline["open_pipeline"] == 20301
    assert pipeline["expected_revenue"] == 5666  # 5665.75
    assert pipeline["won_this_month"] == 5000
    assert pipeline["open_deals"] == 6
    assert pipeline["late_deals"] == 1


def test_open_pipeline_by_stage(pipeline):
    assert pipeline["pipeline"] == [
        {"stage": "new", "value": 11000, "expected_revenue": 1100},
        {"stage": "qualified", "value": 2300, "expected_revenue": 575},
        {"stage": "proposal", "value": 3000, "expected_revenue": 990},
        {"stage": "negotiation", "value": 4001, "expected_revenue": 3001},
    ]


def test_funnel(pipeline):
    assert pipeline["funnel"] == [
        {"stage": "new", "value": 27581},
        {"stage": "qualified", "value": 16501},
        {"stage": "proposal", "value": 14201},
        {"stage": "negotiation", "value": 10601},
        {"stage": "won", "value": 6600},
    ]


def test_a_lost_deal_counts_up_to_the_last_open_stage_it_was_in(api):
    deal = api.deal(value=100, stage="negotiation")
    api.move(deal, "qualified")
    api.move(deal, "won")
    api.move(deal, "lost")

    funnel = api.get("/dashboard")["funnel"]

    assert [step["value"] for step in funnel] == [100, 100, 0, 0, 0]


@pytest.mark.parametrize(
    ("minutes", "expected"),
    [
        (5, [100, 100, 0, 0, 0]),  # dropped by mistake and put back
        (6, [100, 100, 100, 100, 0]),  # really reopened, then lost again
    ],
)
def test_a_stage_left_again_within_5_minutes_leaves_no_trace(api, monkeypatch, minutes, expected):
    start = datetime(2026, 3, 15, 9, tzinfo=UTC)

    def move_at(minute, stage):
        monkeypatch.setattr(clock, "now", lambda: start + timedelta(minutes=minute))
        api.move(deal, stage)

    deal = api.deal(value=100, stage="qualified")
    move_at(0, "lost")
    move_at(60, "negotiation")
    move_at(60 + minutes, "lost")

    funnel = api.get("/dashboard")["funnel"]

    assert [step["value"] for step in funnel] == expected


def test_months(pipeline):
    months = pipeline["months"]
    assert [m["month"] for m in months] == [
        "2025-04",
        "2025-05",
        "2025-06",
        "2025-07",
        "2025-08",
        "2025-09",
        "2025-10",
        "2025-11",
        "2025-12",
        "2026-01",
        "2026-02",
        "2026-03",
    ]
    assert months[0] == {"month": "2025-04", "revenue": 700, "deals": 1}
    assert months[-1] == {"month": "2026-03", "revenue": 5000, "deals": 1}
    assert all(m["revenue"] == 0 and m["deals"] == 0 for m in months[1:-1])


def test_months_across_a_change_of_year(api, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-01-01")
    api.deal(value=10, stage="won", close_date="2025-12-31")

    dashboard = api.get("/dashboard")

    assert dashboard["months"][0]["month"] == "2025-02"
    assert dashboard["months"][-2] == {"month": "2025-12", "revenue": 10, "deals": 1}
    assert dashboard["months"][-1] == {"month": "2026-01", "revenue": 0, "deals": 0}
    assert dashboard["won_this_month"] == 0


@pytest.mark.parametrize(("deals", "expected"), [(1, 1), (2, 1), (3, 2)])
def test_only_the_final_figure_is_rounded_halves_up(api, deals, expected):
    for _ in range(deals):
        api.deal(value=1, probability=50)

    assert api.get("/dashboard")["expected_revenue"] == expected


def test_an_empty_dashboard(api):
    dashboard = api.get("/dashboard")

    assert dashboard["open_pipeline"] == dashboard["expected_revenue"] == 0
    assert dashboard["open_deals"] == dashboard["late_deals"] == 0
    assert dashboard["overdue_follow_ups"] == 0
    assert len(dashboard["months"]) == 12
    assert dashboard["follow_ups"] == dashboard["recent_activity"] == []


def test_follow_ups_overdue_first_then_by_date(api):
    contact = api.contact()["id"]
    for name, due in [("later", "2026-03-20"), ("today", "2026-03-15"), ("overdue", "2026-03-14")]:
        api.activity(contact_id=contact, description=name, follow_up_date=due)
    api.activity(contact_id=contact, description="done", follow_up_date="2026-03-01", done=True)
    api.activity(contact_id=contact, description="no follow-up")

    dashboard = api.get("/dashboard")

    assert [(f["description"], f["overdue"], f["due_today"]) for f in dashboard["follow_ups"]] == [
        ("overdue", True, False),
        ("today", False, True),
        ("later", False, False),
    ]
    assert dashboard["overdue_follow_ups"] == 1
    assert dashboard["follow_ups"][0]["contact_name"] == "Ana Silva"


def test_only_the_ten_latest_activities_and_stage_changes(api):
    deal = api.deal()
    for day in range(1, 13):
        api.activity(
            deal_id=deal["id"], description=str(day), happened_at=f"2026-01-{day:02}T12:00:00Z"
        )
    api.move(deal, "qualified")

    recent = api.get("/dashboard")["recent_activity"]

    assert len(recent) == 10
    assert recent[0]["kind"] == "stage_change"
    assert recent[0]["deal_name"] == "Renewal"
    assert [entry["description"] for entry in recent[1:]] == [str(day) for day in range(12, 3, -1)]


def test_a_follow_up_names_the_organization_of_its_contact_or_else_its_deal(api):
    theirs = api.organization(name="Contact Ltd")["id"]
    other = api.organization(name="Deal Ltd")["id"]
    contact = api.contact(organization_id=theirs)["id"]
    deal = api.deal(organization_id=other)["id"]
    for day, links in enumerate(
        [
            {"contact_id": contact, "deal_id": deal},
            {"deal_id": deal},
            {"contact_id": api.contact()["id"]},
        ]
    ):
        api.activity(follow_up_date=f"2026-03-2{day}", **links)

    follow_ups = api.get("/dashboard")["follow_ups"]

    assert [f["organization_name"] for f in follow_ups] == ["Contact Ltd", "Deal Ltd", None]


def test_every_deal_is_counted_even_when_it_adds_no_value(api):
    assert api.get("/dashboard")["deal_count"] == 0

    api.deal(value=0, stage="lost")

    assert api.get("/dashboard")["deal_count"] == 1
