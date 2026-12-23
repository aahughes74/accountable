import pytest


@pytest.fixture(autouse=True)
def temporary_database(tmp_path, monkeypatch):
    """Every test gets its own database, so the real one is never touched."""
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_URL", f"sqlite:///{path.as_posix()}")
    return path
