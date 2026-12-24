from datetime import date, timedelta

from accountable import clock


def test_today_is_the_computers_local_date(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TODAY")

    assert clock.today() == date.today()


def test_now_is_in_utc_and_on_the_same_local_day_as_today(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2025-12-31")

    now = clock.now()

    assert now.utcoffset() == timedelta(0)
    assert now.astimezone().date() == clock.today() == date(2025, 12, 31)
