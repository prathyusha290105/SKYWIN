"""Phase 1 placeholder runtime managing agent state and task intake."""

from __future__ import annotations

import logging
import time
import uuid
from datetime import datetime, timezone

from app.models.schemas import (
    AgentState,
    AgentStatusResponse,
    ControlActionResponse,
    ModelsReadiness,
    TaskHistoryItem,
    TaskRequest,
    TaskResponse,
    TaskStatus,
)
from app.safety.policy import SafetyPolicy

logger = logging.getLogger(__name__)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class AgentRuntime:
    """Manages SKYWIN's local lifecycle state during Phase 1.

    IMPORTANT: Real local AI inference, desktop perception, planning, and OS
    control are NOT implemented in Phase 1. Task submissions return clearly
    labeled placeholder responses.
    """

    def __init__(self, safety_policy: SafetyPolicy) -> None:
        self._safety_policy = safety_policy
        self._started_at = time.monotonic()
        self._state = AgentState.IDLE
        self._active_task_id: str | None = None
        self._tasks: list[TaskHistoryItem] = []

    @property
    def state(self) -> AgentState:
        return self._state

    @property
    def models_readiness(self) -> ModelsReadiness:
        # Phase 1: no local model runtimes are loaded.
        return ModelsReadiness(
            llm=False,
            vision=False,
            speech_stt=False,
            speech_tts=False,
        )

    def get_status(
        self,
        windows_bridge_connected: bool = False,
        screen_capture_active: bool = False,
    ) -> AgentStatusResponse:
        uptime = round(max(0.0, time.monotonic() - self._started_at), 2)
        if windows_bridge_connected:
            idle_msg = (
                "Placeholder AI runtime with live Windows perception bridge connected "
                "(read-only mode)."
            )
        else:
            idle_msg = (
                "Placeholder runtime ready. Local AI models and desktop bridge are not connected yet."
            )
        message_map = {
            AgentState.IDLE: idle_msg,
            AgentState.PAUSED: "Agent runtime is paused. New tasks will be acknowledged as paused.",
            AgentState.STOPPING: "Stop requested. No active desktop actions are running.",
            AgentState.RUNNING: "Task runtime active.",
            AgentState.ERROR: "Agent runtime encountered an error.",
        }
        return AgentStatusResponse(
            state=self._state,
            active_task_id=self._active_task_id,
            uptime_seconds=uptime,
            task_count=len(self._tasks),
            screen_capture_active=screen_capture_active,
            windows_bridge_connected=windows_bridge_connected,
            models_loaded=self.models_readiness,
            local_only=True,
            is_placeholder_runtime=True,
            message=message_map[self._state],
            timestamp=_utc_now(),
        )

    def submit_task(self, request: TaskRequest) -> TaskResponse:
        """Accept a user task and return a clearly marked Phase 1 placeholder response."""
        prompt = request.prompt.strip()
        if not prompt:
            raise ValueError("Task prompt cannot be empty or whitespace only.")

        task_id = f"task_{uuid.uuid4().hex[:12]}"
        session_id = request.session_id or f"session_{uuid.uuid4().hex[:8]}"
        now = _utc_now()

        if self._state == AgentState.PAUSED or self._safety_policy.emergency_stop_active:
            status = TaskStatus.PAUSED
            message = (
                "Placeholder response (Phase 1): Task received while SKYWIN is paused. "
                "No AI model inference or desktop actions were performed."
            )
        else:
            status = TaskStatus.ACCEPTED
            message = (
                "Placeholder response (Phase 1): Task received by the local SKYWIN backend. "
                "Autonomous planning, local LLM/vision inference, and Windows control are not implemented yet."
            )

        logger.info(
            "Received task %s (session=%s, state=%s, placeholder=true, length=%d)",
            task_id,
            session_id,
            self._state.value,
            len(prompt),
        )

        self._tasks.append(
            TaskHistoryItem(
                task_id=task_id,
                session_id=session_id,
                prompt=prompt,
                status=status,
                is_placeholder=True,
                response_message=message,
                received_at=now,
            )
        )

        return TaskResponse(
            task_id=task_id,
            session_id=session_id,
            status=status,
            is_placeholder=True,
            message=message,
            received_prompt=prompt,
            agent_state=self._state,
            received_at=now,
        )

    def list_tasks(self) -> list[TaskHistoryItem]:
        """Return tasks received during the current backend session."""
        return list(self._tasks)

    def pause(self) -> ControlActionResponse:
        """Transition runtime into paused state."""
        self._state = AgentState.PAUSED
        logger.info("Agent runtime paused.")
        return ControlActionResponse(
            action="pause",
            state=self._state,
            message="SKYWIN agent runtime paused. No desktop actions are active in Phase 1.",
            timestamp=_utc_now(),
        )

    def resume(self) -> ControlActionResponse:
        """Clear pause/emergency-stop latch and return runtime to idle."""
        self._safety_policy.reset_emergency_stop()
        self._state = AgentState.IDLE
        logger.info("Agent runtime resumed to idle.")
        return ControlActionResponse(
            action="resume",
            state=self._state,
            message="SKYWIN agent runtime resumed to idle (placeholder mode).",
            timestamp=_utc_now(),
        )

    def stop(self) -> ControlActionResponse:
        """Trigger emergency-stop flag and clear active task state."""
        self._safety_policy.trigger_emergency_stop()
        self._active_task_id = None
        self._state = AgentState.IDLE
        logger.warning("Agent stop requested; emergency stop flag tripped.")
        return ControlActionResponse(
            action="stop",
            state=self._state,
            message="Stop signal recorded. No background tasks or OS actions are running in Phase 1.",
            timestamp=_utc_now(),
        )
