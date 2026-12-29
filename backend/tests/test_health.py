import pytest
from conftest import signed_in


def test_health_answers_using_the_temporary_database(temporary_database, empty_database):
    with signed_in() as client:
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
