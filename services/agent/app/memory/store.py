"""Memory store interface foundation for future local persistence."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class MemoryStore(ABC):
    """Abstract contract for future local SQLite / vector memory backends."""

    @abstractmethod
    def save(self, key: str, value: dict[str, Any]) -> None:
        """Persist a structured memory record locally."""

    @abstractmethod
    def get(self, key: str) -> dict[str, Any] | None:
        """Retrieve a memory record by key."""

    @abstractmethod
    def delete(self, key: str) -> bool:
        """Remove a memory record by key."""
