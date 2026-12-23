import pytest
from fastapi.testclient import TestClient

from accountable.main import create_app


def test_health_answers_using_the_temporary_database(temporary_database):
    with TestClient(create_app(), base_url="http://127.0.0.1") as client:
        response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert temporary_database.exists()


@pytest.mark.parametrize(
    ("host", "status"),
    [("127.0.0.1:8000", 200), ("localhost:5173", 200), ("attacker.example", 400)],
)
def test_only_this_computers_names_are_answered(client, host, status):
    assert client.get("/api/contacts", headers={"Host": host}).status_code == status
