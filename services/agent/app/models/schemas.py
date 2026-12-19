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
