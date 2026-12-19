"""Phase 2 perception protocol and API tests (using deterministic fake bridge)."""

from __future__ import annotations

import base64
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.bridge.protocol import (
    BridgeError,
    BridgeUnavailableError,
    decode_response,
    encode_request,
    validate_pipe_name,
)
from app.config.settings import Settings
from app.main import create_app


# Valid 1x1 transparent PNG bytes for transport schema verification.
_TINY_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
)


class _FakeBridgeClient:
    def __init__(self, connected: bool = True) -> None:
        self.pipe_name = "skywin-test-pipe"
        self.pipe_address = r"\\.\pipe\skywin-test-pipe"
        self.is_connected = connected
        self.capture_active = False
        self.last_error: str | None = None

    async def disconnect_async(self) -> None:
        self.is_connected = False
        self.capture_active = False

    async def connect_async(self) -> dict:
        self.is_connected = True
        return {"pong": True, "version": "0.2.0"}

    async def get_status_async(self, auto_connect: bool = True) -> dict | None:
        if not self.is_connected and not auto_connect:
            return None
        if not self.is_connected:
            return None
        return {
            "version": "0.2.0",
            "is_connected_to_agent": True,
            "screen_capture_active": self.capture_active,
            "input_control_enabled": False,
            "emergency_stop_active": False,
            "windows_graphics_capture_supported": True,
        }

    def snapshot_state(self) -> dict:
        return {
            "connected": self.is_connected,
            "pipe_name": self.pipe_name,
            "pipe_path": self.pipe_address,
            "bridge_version": "0.2.0" if self.is_connected else None,
            "screen_capture_active": self.capture_active,
            "wgc_supported": True,
            "last_connected_at": "2026-12-19T00:00:00Z" if self.is_connected else None,
            "last_error": self.last_error,
            "read_only": True,
        }

    async def enumerate_windows_async(self) -> dict:
        if not self.is_connected:
            raise BridgeUnavailableError("Bridge offline")
        now = datetime.now(timezone.utc).isoformat()
        win = {
            "handle": 123456,
            "handle_hex": "0x1E240",
            "title": "Notepad - test.txt",
            "process_name": "notepad",
            "process_id": 4242,
            "is_visible": True,
            "is_minimized": False,
            "is_active": True,
            "bounds": {"left": 100, "top": 100, "width": 800, "height": 600},
        }
        return {"windows": [win], "active_window": win, "count": 1, "timestamp": now}

    async def enumerate_monitors_async(self) -> dict:
        if not self.is_connected:
            raise BridgeUnavailableError("Bridge offline")
        now = datetime.now(timezone.utc).isoformat()
        return {
            "monitors": [
                {
                    "handle": 65537,
                    "handle_hex": "0x10001",
                    "device_name": r"\\.\DISPLAY1",
                    "is_primary": True,
                    "bounds": {"left": 0, "top": 0, "width": 1920, "height": 1080},
                    "work_area": {"left": 0, "top": 0, "width": 1920, "height": 1040},
                }
            ],
            "count": 1,
            "timestamp": now,
        }

    async def start_capture_session_async(
        self, target_type: str, target_handle: int | str, user_activated: bool
    ) -> dict:
        if not user_activated:
            raise BridgeError("INVALID_REQUEST", "Explicit user activation required.")
        self.capture_active = True
        return {
            "session_id": "cap_test0001",
            "target_type": target_type,
            "target_handle": int(target_handle),
            "target_handle_hex": hex(int(target_handle)),
            "target_title": "Notepad - test.txt",
            "is_active": True,
            "started_at": datetime.now(timezone.utc).isoformat(),
        }

    async def stop_capture_session_async(self) -> dict:
        self.capture_active = False
        return {
            "stopped": True,
            "screen_capture_active": False,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    async def capture_frame_async(
        self,
        target_type: str | None = None,
        target_handle: int | str | None = None,
        user_activated: bool = False,
    ) -> dict:
        if not self.capture_active and not user_activated:
            raise BridgeError("CAPTURE_NOT_ACTIVE", "No capture session active.")
        return {
            "metadata": {
                "width": 1,
                "height": 1,
                "pixel_format": "B8G8R8A8_UNORM",
                "mime_type": "image/png",
                "target_type": target_type or "window",
                "target_handle": int(target_handle or 123456),
                "target_handle_hex": hex(int(target_handle or 123456)),
                "target_title": "Notepad - test.txt",
                "capture_method": "Windows.Graphics.Capture",
                "byte_length": len(_TINY_PNG),
                "captured_at": datetime.now(timezone.utc).isoformat(),
            },
            "image_base64": base64.b64encode(_TINY_PNG).decode("ascii"),
            "session_id": "cap_test0001" if self.capture_active else None,
        }


def test_protocol_validation_and_framing() -> None:
    assert validate_pipe_name("skywin-bridge-v1") == "skywin-bridge-v1"
    with pytest.raises(ValueError):
        validate_pipe_name(r"\\remote\pipe\evil")

    with pytest.raises(BridgeError) as exc_info:
        encode_request("execute_shell", {"cmd": "whoami"})
    assert exc_info.value.code == "UNKNOWN_COMMAND"

    rid, frame = encode_request("ping", {})
    assert rid.startswith("req_")
    assert len(frame) > 4

    decoded = decode_response(
        b'{"protocol_version":"1.0","request_id":"req_1","ok":true,"data":{"pong":true},"error":null}'
    )
    assert decoded.ok is True
    assert decoded.data["pong"] is True


def test_perception_endpoints_and_capture_lifecycle() -> None:
    fake_bridge = _FakeBridgeClient(connected=True)
    app = create_app(Settings(host="127.0.0.1", environment="test"), bridge_client=fake_bridge)  # type: ignore[arg-type]

    with TestClient(app) as client:
        assert client.get("/health").json()["bridge_connected"] is True
        assert client.get("/api/v1/status").json()["windows_bridge_connected"] is True

        win_res = client.get("/api/v1/perception/windows")
        assert win_res.status_code == 200
        assert win_res.json()["count"] == 1
        assert win_res.json()["active_window"]["process_name"] == "notepad"

        mon_res = client.get("/api/v1/perception/monitors")
        assert mon_res.status_code == 200
        assert mon_res.json()["monitors"][0]["is_primary"] is True

        # Reject implicit capture without user activation.
        denied = client.post(
            "/api/v1/perception/capture/start",
            json={"target_type": "window", "target_handle": 123456, "user_activated": False},
        )
        assert denied.status_code == 422

        # Explicitly start capture session.
        started = client.post(
            "/api/v1/perception/capture/start",
            json={"target_type": "window", "target_handle": 123456, "user_activated": True},
        )
        assert started.status_code == 200
        assert client.get("/api/v1/status").json()["screen_capture_active"] is True

        # Capture a single frame.
        frame = client.post("/api/v1/perception/capture/frame", json={})
        assert frame.status_code == 200
        raw_png = base64.b64decode(frame.json()["image_base64"])
        assert raw_png.startswith(b"\x89PNG\r\n\x1a\n")

        # Stop agent must also stop active capture session.
        assert client.post("/api/v1/agent/stop").status_code == 200
        assert client.get("/api/v1/status").json()["screen_capture_active"] is False

        # Emergency stop blocks new capture until resumed.
        blocked = client.post(
            "/api/v1/perception/capture/start",
            json={"target_type": "window", "target_handle": 123456, "user_activated": True},
        )
        assert blocked.status_code == 409
