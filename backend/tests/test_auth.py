"""Signed in or refused (A5), and who the person is."""

import io
import json
import time
from urllib.error import URLError

import auth_stand_in
import jwt
import pytest
from accountable.main import create_app
from conftest import Api, bearer, signed_in
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient

FETCH_KEYS = jwt.PyJWKClient.fetch_data
NOW = int(time.time())

BAD_HEADERS = {
    "missing": {},
    "not a bearer token": {"Authorization": f"Basic {auth_stand_in.token()}"},
    "not a token": {"Authorization": "Bearer nonsense"},
    "expired": bearer(exp=NOW - 60),
    "from another issuer": bearer(iss="https://elsewhere.example/auth/v1"),
    "badly signed": bearer(key=ec.generate_private_key(ec.SECP256R1())),
    "for another audience": bearer(aud="anon"),
    "without an expiry": bearer(exp=None),
    "without a person": bearer(sub=None),
}


@pytest.fixture
def app():
    return create_app()


@pytest.fixture
def visitor(app, empty_database):
    with TestClient(app, base_url="http://127.0.0.1") as client:
        yield client


def every_address(app: FastAPI) -> list[tuple[str, str]]:
    paths = app.openapi()["paths"]
    return [
        (method.upper(), path.replace("{record_id}", "1"))
        for path, methods in paths.items()
        for method in methods
        if path != "/api/health"
    ]


@pytest.mark.parametrize("headers", BAD_HEADERS.values(), ids=BAD_HEADERS)
def test_every_address_refuses_a_bad_sign_in(app, visitor, headers):
    addresses = every_address(app)

    assert len(addresses) > 20
    for method, path in [*addresses, ("GET", "/api/nothing-here"), ("POST", "/api/health")]:
        response = visitor.request(method, path, headers=headers, json={"name": "A"})
        assert response.status_code == 401, (method, path)


def test_health_needs_no_sign_in(visitor):
    assert visitor.get("/api/health").json() == {"status": "ok"}


def test_an_address_that_does_not_exist_is_404_when_signed_in(visitor):
    assert visitor.get("/api/nothing-here", headers=bearer()).status_code == 404


def key_server_answers(monkeypatch, reply: bytes | Exception) -> None:
    """Fetches the keys for real, from a server that gives this answer."""

    def answer(*args, **kwargs):
        if isinstance(reply, Exception):
            raise reply
        return io.BytesIO(reply)

    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", FETCH_KEYS)
    monkeypatch.setattr("urllib.request.OpenerDirector.open", answer)


NOT_FOR_SIGNING = json.dumps({"keys": [auth_stand_in.jwks()["keys"][0] | {"use": "enc"}]})
NO_KEYS = {
    "cannot be reached": URLError("offline"),
    "connection dropped": ConnectionResetError(),
    "an error page": b"<html>Bad gateway</html>",
    "not a JSON object": b"[]",
    "an empty list": b'{"keys": []}',
    "none for signing": NOT_FOR_SIGNING.encode(),
}
UNKNOWN_KEY = jwt.encode({}, auth_stand_in.KEY, algorithm="ES256", headers={"kid": "other"})


@pytest.mark.parametrize("reply", NO_KEYS.values(), ids=NO_KEYS)
def test_public_keys_that_cannot_be_fetched_do_not_sign_anyone_out(visitor, monkeypatch, reply):
    key_server_answers(monkeypatch, reply)

    response = visitor.get("/api/contacts", headers=bearer())

    assert response.status_code == 503


def test_a_token_signed_with_a_key_that_is_not_published_is_refused(visitor):
    headers = {"Authorization": f"Bearer {UNKNOWN_KEY}"}

    assert visitor.get("/api/contacts", headers=headers).status_code == 401


def test_a_failed_look_for_a_new_key_does_not_sign_anyone_out(app, visitor, monkeypatch):
    assert visitor.get("/api/contacts", headers=bearer()).status_code == 200
    # Otherwise the keys are not fetched again so soon
    app.state.checker.keys.cooldown_duration = 0
    key_server_answers(monkeypatch, b"<html>Bad gateway</html>")

    headers = {"Authorization": f"Bearer {UNKNOWN_KEY}"}

    assert visitor.get("/api/contacts", headers=headers).status_code == 503
    assert visitor.get("/api/contacts", headers=bearer()).status_code == 200


def test_the_person_comes_from_the_token_only(client):
    body = {"name": "A", "created_by": auth_stand_in.PEOPLE[auth_stand_in.ALEX]["id"]}

    response = client.post("/api/organizations", json=body)

    assert response.status_code == 422
    assert "created_by" in response.json()["errors"]


def test_a_person_is_shown_by_full_name_or_else_email(client):
    assert client.get("/api/me").json() == {"name": "Sam Jones", "email": auth_stand_in.SAM}
    assert client.get("/api/me", headers=bearer(auth_stand_in.ALEX)).json() == {
        "name": auth_stand_in.ALEX,
        "email": auth_stand_in.ALEX,
    }


def test_a_name_the_person_can_set_themselves_is_ignored(client):
    claimed = bearer(user_metadata={"full_name": "Somebody Else"})

    assert client.get("/api/me", headers=claimed).json()["name"] == "Sam Jones"


def test_a_changed_name_shows_once_the_person_is_back_with_a_new_token(empty_database):
    with signed_in() as client:
        Api(client).organization()
        renamed = bearer(app_metadata={"full_name": "Sam Smith"})

        listed = client.get("/api/organizations", headers=renamed).json()

    assert listed[0]["created_by"] == "Sam Smith"
