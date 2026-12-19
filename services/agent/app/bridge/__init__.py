"""Windows named-pipe bridge client package."""

from app.bridge.client import WindowsBridgeClient
from app.bridge.protocol import (
    ALLOWED_COMMANDS,
    DEFAULT_PIPE_NAME,
    PROTOCOL_VERSION,
    BridgeError,
    BridgeUnavailableError,
    IpcResponse,
)

__all__ = [
    "ALLOWED_COMMANDS",
    "DEFAULT_PIPE_NAME",
    "PROTOCOL_VERSION",
    "BridgeError",
    "BridgeUnavailableError",
    "IpcResponse",
    "WindowsBridgeClient",
]
