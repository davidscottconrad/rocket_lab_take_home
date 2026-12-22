"""Seed data, startup and serving the built frontend."""

from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app import routes
from app.main import app, mount_frontend
from app.repository import TelemetryRepository
from app.schemas import Status
from app.seed import seed


def test_seed_data_fills_several_pages():
    repo = TelemetryRepository()

    seed(repo)

    entries, total = repo.list(None, None, "timestamp", "desc", page=1, page_size=100)
    assert total > 40  # more than two pages of 20
    assert {e.status for e in entries} == set(Status)
    assert entries[0].timestamp <= datetime.now(timezone.utc)


@pytest.mark.parametrize("value, seeded", [(None, True), ("false", False)])
def test_startup_seeds_unless_turned_off(monkeypatch, value, seeded):
    # A repository of its own, so nothing is left in the shared one.
    monkeypatch.setattr(routes, "repository", TelemetryRepository())
    if value is None:
        monkeypatch.delenv("SEED_DATA", raising=False)
    else:
        monkeypatch.setenv("SEED_DATA", value)

    # Startup code only runs when TestClient is used as a context manager.
    with TestClient(app) as client:
        assert (client.get("/telemetry").json()["total"] > 0) is seeded


def test_frontend_is_served_without_hiding_the_api(client, monkeypatch, tmp_path):
    (tmp_path / "index.html").write_text("<h1>Built app</h1>")
    # Drop the mount of a real local build, which would answer first.
    others = [r for r in app.router.routes if getattr(r, "name", None) != "frontend"]
    monkeypatch.setattr(app.router, "routes", others)

    mount_frontend(app, tmp_path)

    assert client.get("/").text == "<h1>Built app</h1>"
    assert client.get("/telemetry").json()["total"] == 0
    for path in ["/satellites", "/docs", "/openapi.json", "/boot-id"]:
        response = client.get(path)
        assert response.status_code == 200
        assert "Built app" not in response.text
