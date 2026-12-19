"""Structured Pydantic schemas for the SKYWIN local agent API."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class AgentState(str, Enum):
    """Lifecycle states reported by the local agent runtime."""

    IDLE = "idle"
    RUNNING = "running"
    PAUSED = "paused"
    STOPPING = "stopping"
    ERROR = "error"


class TaskStatus(str, Enum):
    """Execution states for a submitted user task."""

    ACCEPTED = "accepted"
    QUEUED = "queued"
    PAUSED = "paused"
    STOPPED = "stopped"
    COMPLETED = "completed"
    FAILED = "failed"


class ModelsReadiness(BaseModel):
    """Load status for each planned local AI model modality."""

    llm: bool = False
    vision: bool = False
    speech_stt: bool = False
    speech_tts: bool = False


class HealthResponse(BaseModel):
    """Health check response returned by GET /health."""

    status: str = "ok"
    service: str
    version: str
    environment: str
    bind_host: str
    local_only: bool = True
    bridge_connected: bool = False
    models_loaded: ModelsReadiness = Field(default_factory=ModelsReadiness)
    timestamp: datetime


class TaskRequest(BaseModel):
    """Incoming user task submitted by the desktop application."""

    prompt: str = Field(
        ...,
        min_length=1,
        max_length=8000,
        description="Natural-language task instruction for SKYWIN.",
    )
    session_id: str | None = Field(
        default=None,
        max_length=128,
        description="Optional conversation or workflow session identifier.",
    )
    metadata: dict[str, Any] = Field(
        default_factory=dict,
        description="Optional non-sensitive client metadata.",
    )


class TaskResponse(BaseModel):
    """Structured response returned after receiving a user task."""

    task_id: str
    session_id: str
    status: TaskStatus
    is_placeholder: bool = Field(
        default=True,
        description="Explicitly indicates that local AI execution is not yet implemented.",
    )
    message: str
    received_prompt: str
    agent_state: AgentState
    received_at: datetime


class TaskHistoryItem(BaseModel):
    """Summary entry for a task received during the current backend session."""

    task_id: str
    session_id: str
    prompt: str
    status: TaskStatus
    is_placeholder: bool = True
    response_message: str
    received_at: datetime


class AgentStatusResponse(BaseModel):
    """Current operational status of the SKYWIN local agent service."""

    state: AgentState
    active_task_id: str | None = None
    uptime_seconds: float
    task_count: int
    screen_capture_active: bool = False
    windows_bridge_connected: bool = False
    models_loaded: ModelsReadiness = Field(default_factory=ModelsReadiness)
    local_only: bool = True
    is_placeholder_runtime: bool = True
    message: str
    timestamp: datetime


class ControlActionResponse(BaseModel):
    """Result of a Pause, Resume, or Stop control request."""

    action: str
    state: AgentState
    message: str
    timestamp: datetime


class ScreenBounds(BaseModel):
    """Screen coordinates in physical pixels (Per-Monitor DPI v2)."""

    left: int
    top: int
    width: int
    height: int


class WindowInfo(BaseModel):
    """Read-only metadata describing a top-level Windows desktop application."""

    handle: int
    handle_hex: str
    title: str
    process_name: str
    process_id: int
    is_visible: bool
    is_minimized: bool
    is_active: bool
    bounds: ScreenBounds


class MonitorInfo(BaseModel):
    """Read-only metadata describing a connected display monitor."""

    handle: int
    handle_hex: str
    device_name: str
    is_primary: bool
    bounds: ScreenBounds
    work_area: ScreenBounds


class BridgeStatusResponse(BaseModel):
    """Detailed connection and read-only capability status of the Windows bridge."""

    connected: bool
    pipe_name: str
    pipe_path: str
    bridge_version: str | None = None
    screen_capture_active: bool = False
    wgc_supported: bool = False
    input_control_enabled: bool = False
    emergency_stop_active: bool = False
    active_capture_session_id: str | None = None
    active_capture_target_type: str | None = None
    active_capture_target_handle: str | None = None
    active_capture_target_title: str | None = None
    last_connected_at: str | None = None
    last_error: str | None = None
    read_only: bool = True
    timestamp: datetime


class WindowListResponse(BaseModel):
    """Response containing currently open Windows desktop applications."""

    windows: list[WindowInfo]
    active_window: WindowInfo | None = None
    count: int
    timestamp: datetime


class MonitorListResponse(BaseModel):
    """Response containing connected display monitors."""

    monitors: list[MonitorInfo]
    count: int
    timestamp: datetime


class CaptureSessionRequest(BaseModel):
    """Explicit user request to start a Windows Graphics Capture session."""

    target_type: str = Field(..., pattern="^(window|monitor)$")
    target_handle: int | str
    user_activated: bool = Field(
        default=False,
        description="Must be explicitly true to activate screen capture.",
    )


class CaptureSessionResponse(BaseModel):
    """Metadata of an active capture session."""

    session_id: str
    target_type: str
    target_handle: int
    target_handle_hex: str
    target_title: str
    is_active: bool
    started_at: datetime


class CaptureStopResponse(BaseModel):
    """Result of stopping an active capture session."""

    stopped: bool
    screen_capture_active: bool
    timestamp: datetime


class CaptureFrameRequest(BaseModel):
    """On-demand single-frame capture request."""

    target_type: str | None = Field(default=None, pattern="^(window|monitor)$")
    target_handle: int | str | None = None
    user_activated: bool = Field(
        default=False,
        description="Required when no capture session is already active.",
    )


class CaptureFrameMetadata(BaseModel):
    """Metadata accompanying a captured PNG screenshot."""

    width: int
    height: int
    pixel_format: str
    mime_type: str
    target_type: str
    target_handle: int
    target_handle_hex: str
    target_title: str
    capture_method: str
    byte_length: int
    captured_at: datetime


class CaptureFrameResponse(BaseModel):
    """Single-frame screenshot payload encoded as base64 PNG."""

    metadata: CaptureFrameMetadata
    image_base64: str
    session_id: str | None = None
