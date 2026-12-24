"""Changes are kept, and saved all together or not at all (G3)."""

from datetime import UTC, datetime

import pytest
from accountable import config, db
from accountable.main import create_app
from conftest import Api
from fastapi.testclient import TestClient
from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError, OperationalError


def test_data_is_kept_after_a_restart(empty_database):
    with TestClient(create_app(), base_url="http://127.0.0.1") as client:
        deal = Api(client).deal()

    with TestClient(create_app(), base_url="http://127.0.0.1") as client:
        assert Api(client).get("/deals") == [deal]


@pytest.fixture
def engine(client):
    engine = db.open_engine(config.database_url())
    yield engine
    engine.dispose()


def test_foreign_keys_are_checked(engine):
    with pytest.raises(IntegrityError), db.transaction(engine) as connection:
        connection.execute(
            insert(db.metadata.tables["stage_changes"]).values(
                deal_id=99,
                from_stage="new",
                to_stage="won",
                changed_at=datetime(2026, 1, 1, tzinfo=UTC),
            )
        )


def test_a_failed_transaction_saves_nothing(engine):
    with pytest.raises(RuntimeError), db.transaction(engine) as connection:
        connection.execute(insert(db.app_meta).values(key="a", value="1"))
        raise RuntimeError

    with engine.connect() as connection:
        assert "a" not in connection.execute(select(db.app_meta.c.key)).scalars().all()


def test_a_transaction_holds_the_write_lock_from_the_start(engine):
    """So a second change can't read the card order while the first is still changing it."""
    other = db.create_engine(
        config.database_url(), connect_args={"isolation_level": "IMMEDIATE", "timeout": 0.1}
    )
    with (
        db.transaction(engine),
        pytest.raises(OperationalError, match="locked"),
        db.transaction(other),
    ):
        pass
    other.dispose()


def test_many_moves_at_once_leave_the_column_in_order(api):
    from concurrent.futures import ThreadPoolExecutor

    organization = api.organization()["id"]
    cards = [api.deal(str(n), organization_id=organization) for n in range(12)]

    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(lambda card: api.move(card, "qualified"), cards))

    assert sorted(d["position"] for d in api.get("/deals")) == list(range(12))
