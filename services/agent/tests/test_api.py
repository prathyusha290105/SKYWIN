"""API and safety tests for the SKYWIN Phase 1 agent backend."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config.settings import Settings
from app.main import create_app


@pytest.fixture()
def client() -> TestClient:
    app = create_app(Settings(host="127.0.0.1", port=8765, environment="test"))
    with TestClient(app) as test_client:
        yield test_client


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["local_only"] is True
    assert data["bind_host"] == "127.0.0.1"
    assert data["bridge_connected"] is False
    assert data["models_loaded"]["llm"] is False


def test_agent_status_endpoint(client: TestClient) -> None:
    response = client.get("/api/v1/status")
    assert response.status_code == 200
    data = response.json()
    assert data["state"] == "idle"
    assert data["is_placeholder_runtime"] is True
    assert data["screen_capture_active"] is False
    assert data["windows_bridge_connected"] is False
    assert data["local_only"] is True


def test_submit_task_returns_placeholder_response(client: TestClient) -> None:
    response = client.post(
        "/api/v1/tasks",
        json={"prompt": "Inspect the active window layout", "session_id": "test_session"},
    )
    assert response.status_code == 202
    data = response.json()
    assert data["is_placeholder"] is True
    assert data["status"] == "accepted"
    assert data["session_id"] == "test_session"
    assert "placeholder" in data["message"].lower()

    history = client.get("/api/v1/tasks")
    assert history.status_code == 200
    items = history.json()
    assert len(items) == 1
    assert items[0]["task_id"] == data["task_id"]


def test_submit_blank_task_rejected(client: TestClient) -> None:
    response = client.post("/api/v1/tasks", json={"prompt": "   "})
    assert response.status_code == 422


def test_pause_resume_stop_controls(client: TestClient) -> None:
    pause_res = client.post("/api/v1/agent/pause")
    assert pause_res.status_code == 200
    assert pause_res.json()["state"] == "paused"

    paused_task = client.post("/api/v1/tasks", json={"prompt": "Wait while paused"})
    assert paused_task.status_code == 202
    assert paused_task.json()["status"] == "paused"

    stop_res = client.post("/api/v1/agent/stop")
    assert stop_res.status_code == 200
    assert stop_res.json()["state"] == "idle"

    resume_res = client.post("/api/v1/agent/resume")
    assert resume_res.status_code == 200
    assert resume_res.json()["state"] == "idle"


def test_non_loopback_host_rejected() -> None:
    with pytest.raises(ValueError, match="loopback"):
        Settings(host="0.0.0.0")
