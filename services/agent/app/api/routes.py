"""HTTP API routes for the SKYWIN local agent service."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Request, status

from app.agent.runtime import AgentRuntime
from app.config.settings import Settings
from app.models.schemas import (
    AgentStatusResponse,
    ControlActionResponse,
    HealthResponse,
    TaskHistoryItem,
    TaskRequest,
    TaskResponse,
)

router = APIRouter()


def _get_runtime(request: Request) -> AgentRuntime:
    return request.app.state.runtime


def _get_settings(request: Request) -> Settings:
    return request.app.state.settings


@router.get("/health", response_model=HealthResponse, tags=["system"])
async def health_check(request: Request) -> HealthResponse:
    """Return service liveness and local-only readiness metadata."""
    settings = _get_settings(request)
    runtime = _get_runtime(request)
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.version,
        environment=settings.environment,
        bind_host=settings.host,
        local_only=True,
        bridge_connected=False,
        models_loaded=runtime.models_readiness,
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/api/v1/status", response_model=AgentStatusResponse, tags=["agent"])
async def get_agent_status(request: Request) -> AgentStatusResponse:
    """Return current agent runtime state, uptime, and subsystem readiness."""
    runtime = _get_runtime(request)
    return runtime.get_status()


@router.post(
    "/api/v1/tasks",
    response_model=TaskResponse,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["tasks"],
)
async def create_task(payload: TaskRequest, request: Request) -> TaskResponse:
    """Accept a user task and return a clearly marked Phase 1 placeholder response."""
    runtime = _get_runtime(request)
    try:
        return runtime.submit_task(payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc


@router.get("/api/v1/tasks", response_model=list[TaskHistoryItem], tags=["tasks"])
async def list_tasks(request: Request) -> list[TaskHistoryItem]:
    """List tasks accepted during the current local backend session."""
    runtime = _get_runtime(request)
    return runtime.list_tasks()


@router.post(
    "/api/v1/agent/pause",
    response_model=ControlActionResponse,
    tags=["control"],
)
async def pause_agent(request: Request) -> ControlActionResponse:
    """Pause the local agent runtime."""
    runtime = _get_runtime(request)
    return runtime.pause()


@router.post(
    "/api/v1/agent/resume",
    response_model=ControlActionResponse,
    tags=["control"],
)
async def resume_agent(request: Request) -> ControlActionResponse:
    """Resume the local agent runtime from paused/stopped state."""
    runtime = _get_runtime(request)
    return runtime.resume()


@router.post(
    "/api/v1/agent/stop",
    response_model=ControlActionResponse,
    tags=["control"],
)
async def stop_agent(request: Request) -> ControlActionResponse:
    """Trigger the emergency stop latch on the local agent runtime."""
    runtime = _get_runtime(request)
    return runtime.stop()
