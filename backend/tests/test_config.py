"""Which database each way of running uses, and the built app (G1, G5, G12)."""

import pytest
from accountable import config, db
from accountable.main import create_built_app
from conftest import bearer, signed_in

TEAM = "postgresql://team:secret@db.example.com:5432/postgres"


@pytest.fixture
def pages(tmp_path, monkeypatch):
    """A stand-in for the built frontend."""
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<title>Accountable</title>")
    (folder / "assets" / "app.js").write_text("app()")
    (tmp_path / "outside.txt").write_text("outside")
    monkeypatch.setenv("ACCOUNTABLE_DIST", str(folder))


def test_development_and_the_reset_command_never_use_database_url(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DATABASE_URL")
    monkeypatch.setenv("DATABASE_URL", TEAM)

    assert config.database_url() == f"sqlite:///{config.DEFAULT_DATABASE.as_posix()}"
    assert config.built_database_url() == TEAM


def test_a_postgres_address_uses_the_installed_driver():
    engine = db.open_engine(TEAM)

    assert engine.url.drivername == "postgresql+psycopg"
    engine.dispose()


@pytest.mark.parametrize("name", ["SUPABASE_URL", "DATABASE_URL"])
def test_a_missing_setting_is_named(monkeypatch, name):
    monkeypatch.delenv("ACCOUNTABLE_DATABASE_URL")
    monkeypatch.setenv("DATABASE_URL", TEAM)
    monkeypatch.delenv(name)

    with pytest.raises(config.MissingSetting, match=f"^{name} is not set"):
        create_built_app()


def test_the_built_app_serves_its_pages(empty_database, pages):
    with signed_in(create_built_app()) as client:
        for address in ["/", "/deals/3", "/pipeline", "/docs", "/..%2foutside.txt"]:
            response = client.get(address, headers={"Authorization": ""})
            assert response.text == "<title>Accountable</title>", address
        assert client.get("/assets/app.js").text == "app()"
        assert client.get("/api/contacts").json() == []


def test_the_built_app_does_not_serve_a_page_for_an_unknown_api_address(empty_database, pages):
    with signed_in(create_built_app()) as client:
        assert client.get("/api/nothing-here").status_code == 404
        assert client.get("/api").status_code == 404
        assert client.get("/api/contacts", headers={"Authorization": ""}).status_code == 401


def test_on_render_the_app_also_answers_to_its_own_name(empty_database, pages, monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")

    with signed_in(create_built_app()) as client:

        def status(host):
            return client.get("/api/me", headers={"Host": host, **bearer()}).status_code

        assert status("accountable.onrender.com") == 200
        assert status("other.onrender.com") == 400


def test_development_serves_no_pages(client):
    assert client.get("/deals").status_code == 404
