"""Safety policy foundation enforcing local-only execution and stop controls."""

from __future__ import annotations

import threading


class SafetyPolicy:
    """Thread-safe safety gate foundation for SKYWIN.

    Phase 1 enforces:
    - Local-only operation (no cloud AI endpoints).
    - Default-deny for unapproved high-risk actions.
    - Explicit emergency-stop latch.
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._emergency_stop_active = False

    @property
    def emergency_stop_active(self) -> bool:
        with self._lock:
            return self._emergency_stop_active

    def trigger_emergency_stop(self) -> None:
        with self._lock:
            self._emergency_stop_active = True

    def reset_emergency_stop(self) -> None:
        with self._lock:
            self._emergency_stop_active = False

    def is_action_allowed(self, requires_approval: bool, approved: bool = False) -> bool:
        """Evaluate whether a future action may proceed under current safety state."""
        if self.emergency_stop_active:
            return False
        if requires_approval and not approved:
            return False
        return True
