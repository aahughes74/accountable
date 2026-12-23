import pytest
from fastapi.testclient import TestClient

from accountable import config, db, seed
from accountable.main import create_app

TODAY = "2026-03-15"


@pytest.fixture(autouse=True)
def temporary_database(tmp_path, monkeypatch):
    """Every test gets its own database, so the real one is never touched."""
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_URL", f"sqlite:///{path.as_posix()}")
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)
    return path


class Api:
    """Short ways to create and read records in tests."""

    def __init__(self, client: TestClient):
        self.client = client

    def add(self, kind: str, **fields):
        response = self.client.post(f"/api/{kind}", json=fields)
        assert response.status_code == 201, response.text
        return response.json()

    def organization(self, name="Northwind Foods", **fields):
        return self.add("organizations", name=name, **fields)

    def contact(self, name="Ana Silva", **fields):
        return self.add("contacts", name=name, **fields)

    def deal(self, name="Renewal", **fields):
        if "organization_id" not in fields:
            fields["organization_id"] = self.organization()["id"]
        fields.setdefault("value", 1000)
        return self.add("deals", name=name, **fields)

    def activity(self, **fields):
        fields.setdefault("type", "note")
        fields.setdefault("description", "Spoke about the renewal")
        return self.add("activities", **fields)

    def get(self, path: str):
        response = self.client.get(f"/api{path}")
        assert response.status_code == 200, response.text
        return response.json()

    def edit(self, path: str, **fields):
        response = self.client.patch(f"/api{path}", json=fields)
        assert response.status_code == 200, response.text
        return response.json()

    def move(self, deal, stage: str, before=None):
        body = {"stage": stage, "before_id": before["id"] if before else None}
        response = self.client.post(f"/api/deals/{deal['id']}/move", json=body)
        assert response.status_code == 200, response.text
        return response.json()

    def delete(self, path: str):
        response = self.client.delete(f"/api{path}")
        assert response.status_code == 204, response.text

    def errors(self, method: str, path: str, **fields) -> dict[str, str]:
        response = self.client.request(method, f"/api{path}", json=fields)
        assert response.status_code == 422, response.text
        return response.json()["errors"]


@pytest.fixture
def empty_database(temporary_database):
    """Marked as already set up, so the app doesn't add the sample data."""
    engine = db.open_engine(config.database_url())
    db.metadata.create_all(engine)
    with db.transaction(engine) as connection:
        seed.mark_added(connection)
    engine.dispose()


@pytest.fixture
def client(empty_database):
    with TestClient(create_app(), base_url="http://127.0.0.1") as client:
        yield client


@pytest.fixture
def api(client):
    return Api(client)
