"""Tool registry foundation for future controlled SKYWIN capabilities.

No arbitrary shell execution or unrestricted desktop input tools are registered
in Phase 1.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Awaitable, Callable


class ToolRiskLevel(str, Enum):
    """Risk classification used by the safety policy for human approvals."""

    READ_ONLY = "read_only"
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"


ToolHandler = Callable[[dict[str, Any]], Awaitable[dict[str, Any]]]


@dataclass(frozen=True)
class ToolDefinition:
    """Metadata describing a single registered tool."""

    name: str
    description: str
    risk_level: ToolRiskLevel
    requires_approval: bool = True
    metadata: dict[str, Any] = field(default_factory=dict)


class ToolRegistry:
    """In-memory registry for future explicitly approved agent tools."""

    def __init__(self) -> None:
        self._tools: dict[str, ToolDefinition] = {}

    def register(self, definition: ToolDefinition) -> None:
        if definition.name in self._tools:
            raise ValueError(f"Tool '{definition.name}' is already registered.")
        self._tools[definition.name] = definition

    def list_tools(self) -> list[ToolDefinition]:
        return list(self._tools.values())

    def get(self, name: str) -> ToolDefinition | None:
        return self._tools.get(name)
