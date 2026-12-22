import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.repository import TelemetryRepository
from app.routes import get_repository


@pytest.fixture
def client():
    # Made outside the lambda, so every request in a test sees the same data.
    repo = TelemetryRepository()
    app.dependency_overrides[get_repository] = lambda: repo
    yield TestClient(app)
    app.dependency_overrides.clear()
