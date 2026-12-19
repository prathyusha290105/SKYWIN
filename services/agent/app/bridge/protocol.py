"""IPC protocol helpers for the SKYWIN Windows named-pipe bridge (v1.0)."""

from __future__ import annotations

import json
import re
import struct
import uuid
from dataclasses import dataclass
from typing import Any

PROTOCOL_VERSION = "1.0"
DEFAULT_PIPE_NAME = "skywin-bridge-v1"
MAX_REQUEST_BYTES = 64 * 1024
MAX_RESPONSE_BYTES = 32 * 1024 * 1024

_SAFE_PIPE_NAME_RE = re.compile(r"^[a-zA-Z0-9._-]{3,64}$")

ALLOWED_COMMANDS = frozenset(
    {
        "ping",
        "get_status",
        "enumerate_windows",
        "enumerate_monitors",
        "start_capture_session",
        "stop_capture_session",
        "capture_frame",
    }
)


class BridgeError(Exception):
    """Structured error returned by the Windows bridge or protocol validation."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class BridgeUnavailableError(BridgeError):
    """Raised when the local Windows bridge named pipe cannot be reached."""

    def __init__(self, message: str) -> None:
        super().__init__("BRIDGE_UNAVAILABLE", message)


@dataclass(frozen=True)
class IpcResponse:
    """Decoded response envelope from the Windows bridge."""

    protocol_version: str
    request_id: str
    ok: bool
    data: Any
    error_code: str | None
    error_message: str | None
    timestamp: str | None


def validate_pipe_name(pipe_name: str) -> str:
    """Ensure the pipe name is strictly local and free of path traversal characters."""
    cleaned = pipe_name.strip()
    if not _SAFE_PIPE_NAME_RE.match(cleaned):
        raise ValueError(
            f"Invalid bridge pipe name '{pipe_name}'. Must match {_SAFE_PIPE_NAME_RE.pattern}."
        )
    return cleaned


def pipe_path(pipe_name: str) -> str:
    return rf"\\.\pipe\{validate_pipe_name(pipe_name)}"


def encode_request(
    command: str,
    params: dict[str, Any] | None = None,
    request_id: str | None = None,
) -> tuple[str, bytes]:
    """Serialize a validated IPC request into a 4-byte LE length-prefixed frame."""
    normalized_cmd = command.strip().lower()
    if normalized_cmd not in ALLOWED_COMMANDS:
        raise BridgeError(
            "UNKNOWN_COMMAND",
            f"Command '{command}' is not in the Phase 2 read-only allowlist.",
        )

    rid = request_id or f"req_{uuid.uuid4().hex[:12]}"
    envelope = {
        "protocol_version": PROTOCOL_VERSION,
        "request_id": rid,
        "command": normalized_cmd,
        "params": params or {},
    }
    payload = json.dumps(envelope, separators=(",", ":")).encode("utf-8")
    if len(payload) > MAX_REQUEST_BYTES:
        raise BridgeError(
            "INVALID_REQUEST",
            f"Request payload ({len(payload)} bytes) exceeds max limit ({MAX_REQUEST_BYTES} bytes).",
        )
    return rid, struct.pack("<I", len(payload)) + payload


def decode_response(raw_bytes: bytes) -> IpcResponse:
    """Parse and validate a raw UTF-8 JSON response payload."""
    try:
        obj = json.loads(raw_bytes.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise BridgeError("INVALID_RESPONSE", f"Malformed bridge response JSON: {exc}") from exc

    if not isinstance(obj, dict):
        raise BridgeError("INVALID_RESPONSE", "Bridge response payload must be a JSON object.")

    error_obj = obj.get("error")
    error_code = error_obj.get("code") if isinstance(error_obj, dict) else None
    error_message = error_obj.get("message") if isinstance(error_obj, dict) else None

    return IpcResponse(
        protocol_version=str(obj.get("protocol_version", "")),
        request_id=str(obj.get("request_id", "")),
        ok=bool(obj.get("ok", False)),
        data=obj.get("data"),
        error_code=error_code,
        error_message=error_message,
        timestamp=obj.get("timestamp"),
    )
