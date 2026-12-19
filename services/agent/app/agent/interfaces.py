"""Abstract interfaces for SKYWIN's future planning and execution engine."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class Planner(ABC):
    """Breaks a user goal into verifiable, approval-aware steps."""

    @abstractmethod
    async def create_plan(self, goal: str, context: dict[str, Any]) -> list[dict[str, Any]]:
        """Generate a structured execution plan."""


class Executor(ABC):
    """Executes approved plan steps through registered tools and the Windows bridge."""

    @abstractmethod
    async def execute_step(self, step: dict[str, Any]) -> dict[str, Any]:
        """Execute a single planned step under safety policy checks."""
