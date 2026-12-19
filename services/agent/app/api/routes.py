"""HTTP API routes for the SKYWIN local agent service (Phase 1 + Phase 2 perception)."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query, Request, status

from app.agent.runtime import AgentRuntime
from app.bridge.client import WindowsBridgeClient
from app.bridge.protocol import BridgeError, BridgeUnavailableError
from app.config.settings import Settings
from app.models.schemas import (
    AgentStatusResponse,
    BridgeStatusResponse,
    CaptureFrameRequest,
    CaptureFrameResponse,
    CaptureSessionRequest,
    CaptureSessionResponse,
    CaptureStopResponse,
    ControlActionResponse,
    HealthResponse,
    MonitorListResponse,
    TaskHistoryItem,
    TaskRequest,
    TaskResponse,
    WindowListResponse,
)

router = APIRouter()


def _get_runtime(request: Request) -> AgentRuntime:
    return request.app.state.runtime


def _get_settings(request: Request) -> Settings:
    return request.app.state.settings


def _get_bridge(request: Request) -> WindowsBridgeClient:
    return request.app.state.bridge


def _get_safety_policy(request: Request):
    return request.app.state.safety_policy


def _bridge_http_error(exc: BridgeError) -> HTTPException:
    status_map = {
        "BRIDGE_UNAVAILABLE": status.HTTP_503_SERVICE_UNAVAILABLE,
        "INVALID_REQUEST": status.HTTP_422_UNPROCESSABLE_CONTENT,
        "WINDOW_NOT_FOUND": status.HTTP_404_NOT_FOUND,
        "MONITOR_NOT_FOUND": status.HTTP_404_NOT_FOUND,
        "WINDOW_MINIMIZED": status.HTTP_409_CONFLICT,
        "CAPTURE_NOT_ACTIVE": status.HTTP_409_CONFLICT,
        "EMERGENCY_STOP_ACTIVE": status.HTTP_409_CONFLICT,
        "CAPTURE_UNSUPPORTED": status.HTTP_501_NOT_IMPLEMENTED,
        "UNKNOWN_COMMAND": status.HTTP_400_BAD_REQUEST,
    }
    return HTTPException(
        status_code=status_map.get(exc.code, status.HTTP_502_BAD_GATEWAY),
        detail=f"[{exc.code}] {exc.message}",
    )


@router.get("/health", response_model=HealthResponse, tags=["system"])
async def health_check(request: Request) -> HealthResponse:
    """Return service liveness, local-only posture, and live bridge connectivity."""
    settings = _get_settings(request)
    runtime = _get_runtime(request)
    bridge = _get_bridge(request)

    bridge_status = await bridge.get_status_async(auto_connect=settings.bridge_auto_connect)
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.version,
        environment=settings.environment,
        bind_host=settings.host,
        local_only=True,
        bridge_connected=bridge_status is not None,
        models_loaded=runtime.models_readiness,
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/api/v1/status", response_model=AgentStatusResponse, tags=["agent"])
async def get_agent_status(request: Request) -> AgentStatusResponse:
    """Return current agent runtime state, uptime, and live perception status."""
    settings = _get_settings(request)
    runtime = _get_runtime(request)
    bridge = _get_bridge(request)

    bridge_status = await bridge.get_status_async(auto_connect=settings.bridge_auto_connect)
    bridge_connected = bridge_status is not None
    capture_active = bool(bridge_status.get("screen_capture_active", False)) if bridge_status else False

    return runtime.get_status(
        windows_bridge_connected=bridge_connected,
        screen_capture_active=capture_active,
    )


@router.post(
    "/api/v1/tasks",
    response_model=TaskResponse,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["tasks"],
)
async def create_task(payload: TaskRequest, request: Request) -> TaskResponse:
    """Accept a user task and return a clearly marked placeholder response."""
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
    """Trigger emergency stop latch and stop any active screen capture session."""
    runtime = _get_runtime(request)
    bridge = _get_bridge(request)

    if bridge.is_connected:
        try:
            await bridge.stop_capture_session_async()
        except BridgeError:
            pass

    return runtime.stop()


# --- Phase 2: Windows Bridge Connection & Read-Only Desktop Perception ---


@router.get("/api/v1/bridge/status", response_model=BridgeStatusResponse, tags=["bridge"])
async def get_bridge_status(
    request: Request,
    connect: bool = Query(default=True, description="Attempt connection if not yet connected."),
) -> BridgeStatusResponse:
    """Return detailed status of the local Windows named-pipe bridge."""
    bridge = _get_bridge(request)
    live = await bridge.get_status_async(auto_connect=connect)
    snap = bridge.snapshot_state()

    return BridgeStatusResponse(
        connected=live is not None,
        pipe_name=snap["pipe_name"],
        pipe_path=snap["pipe_path"],
        bridge_version=(live.get("version") if live else snap["bridge_version"]),
        screen_capture_active=bool(live.get("screen_capture_active", False)) if live else False,
        wgc_supported=bool(live.get("windows_graphics_capture_supported", False)) if live else False,
        input_control_enabled=bool(live.get("input_control_enabled", False)) if live else False,
        emergency_stop_active=bool(live.get("emergency_stop_active", False)) if live else False,
        active_capture_session_id=live.get("active_capture_session_id") if live else None,
        active_capture_target_type=live.get("active_capture_target_type") if live else None,
        active_capture_target_handle=live.get("active_capture_target_handle") if live else None,
        active_capture_target_title=live.get("active_capture_target_title") if live else None,
        last_connected_at=snap["last_connected_at"],
        last_error=None if live is not None else snap["last_error"],
        read_only=True,
        timestamp=datetime.now(timezone.utc),
    )


@router.post("/api/v1/bridge/connect", response_model=BridgeStatusResponse, tags=["bridge"])
async def connect_bridge(request: Request) -> BridgeStatusResponse:
    """Explicitly connect or reconnect to the local Windows named-pipe bridge."""
    bridge = _get_bridge(request)
    try:
        await bridge.connect_async()
    except BridgeUnavailableError as exc:
        raise _bridge_http_error(exc) from exc
    return await get_bridge_status(request, connect=True)


@router.post("/api/v1/bridge/disconnect", response_model=BridgeStatusResponse, tags=["bridge"])
async def disconnect_bridge(request: Request) -> BridgeStatusResponse:
    """Cleanly disconnect from the local Windows named-pipe bridge."""
    bridge = _get_bridge(request)
    await bridge.disconnect_async()
    return await get_bridge_status(request, connect=False)


@router.get("/api/v1/perception/windows", response_model=WindowListResponse, tags=["perception"])
async def enumerate_windows(request: Request) -> WindowListResponse:
    """List currently open Windows desktop applications (read-only metadata)."""
    bridge = _get_bridge(request)
    try:
        data = await bridge.enumerate_windows_async()
        return WindowListResponse.model_validate(data)
    except BridgeError as exc:
        raise _bridge_http_error(exc) from exc


@router.get("/api/v1/perception/monitors", response_model=MonitorListResponse, tags=["perception"])
async def enumerate_monitors(request: Request) -> MonitorListResponse:
    """List connected display monitors (read-only metadata)."""
    bridge = _get_bridge(request)
    try:
        data = await bridge.enumerate_monitors_async()
        return MonitorListResponse.model_validate(data)
    except BridgeError as exc:
        raise _bridge_http_error(exc) from exc


@router.post(
    "/api/v1/perception/capture/start",
    response_model=CaptureSessionResponse,
    tags=["perception"],
)
async def start_capture_session(
    payload: CaptureSessionRequest,
    request: Request,
) -> CaptureSessionResponse:
    """Explicitly start a Windows Graphics Capture session for a window or monitor."""
    safety = _get_safety_policy(request)
    if safety.emergency_stop_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="[EMERGENCY_STOP_ACTIVE] Resume the agent before starting screen capture.",
        )
    if not payload.user_activated:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Explicit user activation (user_activated=true) is required to start capture.",
        )

    bridge = _get_bridge(request)
    try:
        data = await bridge.start_capture_session_async(
            target_type=payload.target_type,
            target_handle=payload.target_handle,
            user_activated=True,
        )
        return CaptureSessionResponse.model_validate(data)
    except BridgeError as exc:
        raise _bridge_http_error(exc) from exc


@router.post(
    "/api/v1/perception/capture/stop",
    response_model=CaptureStopResponse,
    tags=["perception"],
)
async def stop_capture_session(request: Request) -> CaptureStopResponse:
    """Stop any active Windows Graphics Capture session and release resources."""
    bridge = _get_bridge(request)
    try:
        data = await bridge.stop_capture_session_async()
        return CaptureStopResponse.model_validate(data)
    except BridgeError as exc:
        raise _bridge_http_error(exc) from exc


@router.post(
    "/api/v1/perception/capture/frame",
    response_model=CaptureFrameResponse,
    tags=["perception"],
)
async def capture_frame(
    payload: CaptureFrameRequest,
    request: Request,
) -> CaptureFrameResponse:
    """Capture a single PNG frame on demand via Windows Graphics Capture."""
    safety = _get_safety_policy(request)
    if safety.emergency_stop_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="[EMERGENCY_STOP_ACTIVE] Resume the agent before capturing screenshots.",
        )

    bridge = _get_bridge(request)
    try:
        data = await bridge.capture_frame_async(
            target_type=payload.target_type,
            target_handle=payload.target_handle,
            user_activated=payload.user_activated,
        )
        return CaptureFrameResponse.model_validate(data)
    except BridgeError as exc:
        raise _bridge_http_error(exc) from exc
