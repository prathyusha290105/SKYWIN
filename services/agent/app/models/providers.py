"""Abstract interfaces for future local AI model providers.

All inference providers must execute locally on the user's machine with zero
dependency on external hosted AI APIs.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class LanguageModelProvider(ABC):
    """Interface for a locally hosted language model runtime."""

    @abstractmethod
    def is_loaded(self) -> bool:
        """Return True when a local LLM is loaded and ready for inference."""

    @abstractmethod
    async def generate(self, prompt: str, **kwargs: Any) -> str:
        """Generate a completion locally."""


class VisionModelProvider(ABC):
    """Interface for a locally hosted vision/screen-understanding model."""

    @abstractmethod
    def is_loaded(self) -> bool:
        """Return True when a local vision model is loaded."""

    @abstractmethod
    async def analyze_image(self, image_bytes: bytes, instruction: str) -> str:
        """Analyze a captured desktop frame locally."""


class SpeechToTextProvider(ABC):
    """Interface for local speech recognition (STT)."""

    @abstractmethod
    def is_loaded(self) -> bool:
        """Return True when a local STT model is loaded."""


class TextToSpeechProvider(ABC):
    """Interface for local speech synthesis (TTS)."""

    @abstractmethod
    def is_loaded(self) -> bool:
        """Return True when a local TTS model is loaded."""
