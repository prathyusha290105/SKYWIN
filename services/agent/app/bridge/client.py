"""Thread-safe Windows named-pipe client for the local SKYWIN C# bridge."""

from __future__ import annotations

import asyncio
import logging
import os
import struct
import sys
import threading
import time
from typing import Any

from app.bridge.protocol import (
    DEFAULT_PIPE_NAME,
    MAX_RESPONSE_BYTES,
    BridgeError,
    BridgeUnavailableError,
    IpcResponse,
    decode_response,
    encode_request,
    pipe_path,
    validate_pipe_name,
)

logger = logging.getLogger(__name__)

# Win32 named-pipe constants (used via stdlib ctypes on Windows; zero extra deps).
_GENERIC_READ = 0x80000000
_GENERIC_WRITE = 0x40000000
_OPEN_EXISTING = 3
_INVALID_HANDLE_VALUE = (1 << 64) - 1 if struct.calcsize("P") == 8 else 0xFFFFFFFF
_ERROR_PIPE_BUSY = 231
_ERROR_FILE_NOT_FOUND = 2


class _Win32PipeTransport:
    """Minimal synchronous Win32 named-pipe handle wrapper."""

    def __init__(self, target_path: str, timeout_ms: int = 1500) -> None:
        if sys.platform != "win32":
            raise BridgeUnavailableError("Named-pipe bridge client requires Windows.")

        import ctypes
        from ctypes import wintypes

        self._ctypes = ctypes
        self._wintypes = wintypes
        self._kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        self._kernel32.CreateFileW.restype = wintypes.HANDLE
        self._kernel32.CreateFileW.argtypes = [
            wintypes.LPCWSTR,
            wintypes.DWORD,
            wintypes.DWORD,
            wintypes.LPVOID,
            wintypes.DWORD,
            wintypes.DWORD,
            wintypes.HANDLE,
        ]
        self._kernel32.ReadFile.restype = wintypes.BOOL
        self._kernel32.ReadFile.argtypes = [
            wintypes.HANDLE,
            wintypes.LPVOID,
            wintypes.DWORD,
            ctypes.POINTER(wintypes.DWORD),
            wintypes.LPVOID,
        ]
        self._kernel32.WriteFile.restype = wintypes.BOOL
        self._kernel32.WriteFile.argtypes = [
            wintypes.HANDLE,
            wintypes.LPCVOID,
            wintypes.DWORD,
            ctypes.POINTER(wintypes.DWORD),
            wintypes.LPVOID,
        ]
        self._kernel32.WaitNamedPipeW.restype = wintypes.BOOL
        self._kernel32.WaitNamedPipeW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD]
        self._kernel32.CloseHandle.restype = wintypes.BOOL
        self._kernel32.CloseHandle.argtypes = [wintypes.HANDLE]

        self._path = target_path
        self._handle: int | None = None
        self._open(timeout_ms)

    def _open(self, timeout_ms: int) -> None:
        deadline = time.monotonic() + max(0.2, timeout_ms / 1000.0)
        while True:
            handle = self._kernel32.CreateFileW(
                self._path,
                _GENERIC_READ | _GENERIC_WRITE,
                0,
                None,
                _OPEN_EXISTING,
                0,
                None,
            )
            if handle and handle != _INVALID_HANDLE_VALUE:
                self._handle = int(handle)
                return

            err = self._ctypes.get_last_error()
            if err == _ERROR_PIPE_BUSY:
                remaining_ms = max(50, int((deadline - time.monotonic()) * 1000))
                if time.monotonic() >= deadline:
                    raise BridgeUnavailableError(f"Windows bridge pipe busy at {self._path}.")
                self._kernel32.WaitNamedPipeW(self._path, remaining_ms)
                continue
            if err == _ERROR_FILE_NOT_FOUND:
                raise BridgeUnavailableError(
                    f"Windows bridge is not running (pipe not found: {self._path})."
                )
            raise BridgeUnavailableError(
                f"Failed to open Windows bridge pipe {self._path} (WinError {err})."
            )

    def write_all(self, data: bytes) -> None:
        if self._handle is None:
            raise BridgeUnavailableError("Pipe handle is closed.")
        total = 0
        view = memoryview(data)
        written = self._wintypes.DWORD(0)
        while total < len(data):
            chunk = bytes(view[total:])
            ok = self._kernel32.WriteFile(
                self._handle,
                chunk,
                len(chunk),
                self._ctypes.byref(written),
                None,
            )
            if not ok:
                err = self._ctypes.get_last_error()
                raise BridgeUnavailableError(f"Pipe write failed (WinError {err}).")
            if written.value == 0:
                raise BridgeUnavailableError("Pipe closed during write.")
            total += written.value

    def read_exact(self, size: int) -> bytes:
        if self._handle is None:
            raise BridgeUnavailableError("Pipe handle is closed.")
        out = bytearray()
        read = self._wintypes.DWORD(0)
        while len(out) < size:
            remaining = size - len(out)
            buf = self._ctypes.create_string_buffer(remaining)
            ok = self._kernel32.ReadFile(
                self._handle,
                buf,
                remaining,
                self._ctypes.byref(read),
                None,
            )
            if not ok:
                err = self._ctypes.get_last_error()
                raise BridgeUnavailableError(f"Pipe read failed (WinError {err}).")
            if read.value == 0:
                raise BridgeUnavailableError("Windows bridge closed the pipe connection.")
            out.extend(buf.raw[: read.value])
        return bytes(out)

    def close(self) -> None:
        if self._handle is not None:
            try:
                self._kernel32.CloseHandle(self._handle)
            except Exception:
                pass
            self._handle = None


class WindowsBridgeClient:
    """Manages persistent named-pipe IPC with automatic reconnection on drop."""

    def __init__(
        self,
        pipe_name: str = DEFAULT_PIPE_NAME,
        connect_timeout_ms: int = 1200,
    ) -> None:
        self._pipe_name = validate_pipe_name(pipe_name)
        self._pipe_path = pipe_path(self._pipe_name)
        self._connect_timeout_ms = connect_timeout_ms
        self._lock = threading.Lock()
        self._transport: _Win32PipeTransport | None = None
        self._last_error: str | None = None
        self._last_connected_at: str | None = None
        self._bridge_version: str | None = None
        self._capture_active: bool = False
        self._wgc_supported: bool = False

    @property
    def pipe_name(self) -> str:
        return self._pipe_name

    @property
    def pipe_address(self) -> str:
        return self._pipe_path

    @property
    def is_connected(self) -> bool:
        with self._lock:
            return self._transport is not None

    @property
    def last_error(self) -> str | None:
        with self._lock:
            return self._last_error

    @property
    def capture_active(self) -> bool:
        with self._lock:
            return self._capture_active and self._transport is not None

    @property
    def bridge_version(self) -> str | None:
        with self._lock:
            return self._bridge_version

    @property
    def wgc_supported(self) -> bool:
        with self._lock:
            return self._wgc_supported

    def connect(self) -> dict[str, Any]:
        """Connect (or verify existing connection) to the local Windows bridge."""
        with self._lock:
            self._ensure_connected_locked()
            response = self._send_locked("ping", {})
            if isinstance(response.data, dict):
                self._bridge_version = response.data.get("version")
            return response.data if isinstance(response.data, dict) else {"pong": True}

    def disconnect(self) -> None:
        """Close the local named-pipe connection cleanly."""
        with self._lock:
            self._close_locked()

    def send_command(
        self,
        command: str,
        params: dict[str, Any] | None = None,
        retry_on_disconnect: bool = True,
    ) -> IpcResponse:
        """Send an allowlisted read-only command with optional single reconnect retry."""
        with self._lock:
            last_exc: BridgeUnavailableError | None = None
            attempts = 2 if retry_on_disconnect else 1
            for attempt in range(attempts):
                try:
                    self._ensure_connected_locked()
                    response = self._send_locked(command, params)
                    self._update_cached_state_locked(command, response)
                    return response
                except BridgeUnavailableError as exc:
                    last_exc = exc
                    self._close_locked()
                    self._last_error = exc.message
                    if attempt + 1 < attempts:
                        logger.debug(
                            "Bridge pipe dropped during '%s'; retrying reconnect...", command
                        )
                        continue
            assert last_exc is not None
            raise last_exc

    async def send_command_async(
        self,
        command: str,
        params: dict[str, Any] | None = None,
        retry_on_disconnect: bool = True,
    ) -> IpcResponse:
        return await asyncio.to_thread(
            self.send_command, command, params, retry_on_disconnect
        )

    async def get_status_async(self, auto_connect: bool = True) -> dict[str, Any] | None:
        """Fetch live bridge status; returns None when bridge is offline."""
        if not auto_connect and not self.is_connected:
            return None
        try:
            response = await self.send_command_async("get_status", {}, retry_on_disconnect=True)
            if response.ok and isinstance(response.data, dict):
                return response.data
            return None
        except BridgeUnavailableError:
            return None

    async def connect_async(self) -> dict[str, Any]:
        return await asyncio.to_thread(self.connect)

    async def disconnect_async(self) -> None:
        await asyncio.to_thread(self.disconnect)

    async def enumerate_windows_async(self) -> dict[str, Any]:
        response = await self.send_command_async("enumerate_windows", {})
        self._raise_if_error(response)
        return response.data

    async def enumerate_monitors_async(self) -> dict[str, Any]:
        response = await self.send_command_async("enumerate_monitors", {})
        self._raise_if_error(response)
        return response.data

    async def start_capture_session_async(
        self,
        target_type: str,
        target_handle: int | str,
        user_activated: bool,
    ) -> dict[str, Any]:
        response = await self.send_command_async(
            "start_capture_session",
            {
                "target_type": target_type,
                "target_handle": target_handle,
                "user_activated": user_activated,
            },
        )
        self._raise_if_error(response)
        return response.data

    async def stop_capture_session_async(self) -> dict[str, Any]:
        response = await self.send_command_async("stop_capture_session", {})
        self._raise_if_error(response)
        return response.data

    async def capture_frame_async(
        self,
        target_type: str | None = None,
        target_handle: int | str | None = None,
        user_activated: bool = False,
    ) -> dict[str, Any]:
        params: dict[str, Any] = {"user_activated": user_activated}
        if target_type is not None:
            params["target_type"] = target_type
        if target_handle is not None:
            params["target_handle"] = target_handle
        response = await self.send_command_async("capture_frame", params)
        self._raise_if_error(response)
        return response.data

    def snapshot_state(self) -> dict[str, Any]:
        with self._lock:
            return {
                "connected": self._transport is not None,
                "pipe_name": self._pipe_name,
                "pipe_path": self._pipe_path,
                "bridge_version": self._bridge_version,
                "screen_capture_active": self._capture_active and self._transport is not None,
                "wgc_supported": self._wgc_supported,
                "last_connected_at": self._last_connected_at,
                "last_error": self._last_error,
                "read_only": True,
                "pid_env": os.getpid(),
            }

    def _ensure_connected_locked(self) -> None:
        if self._transport is not None:
            return
        transport = _Win32PipeTransport(self._pipe_path, self._connect_timeout_ms)
        self._transport = transport
        self._last_error = None
        self._last_connected_at = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        logger.info("Connected to SKYWIN Windows bridge at %s", self._pipe_path)

    def _close_locked(self) -> None:
        if self._transport is not None:
            self._transport.close()
            self._transport = None
            logger.info("Disconnected from SKYWIN Windows bridge at %s", self._pipe_path)
        self._capture_active = False

    def _send_locked(self, command: str, params: dict[str, Any] | None) -> IpcResponse:
        if self._transport is None:
            raise BridgeUnavailableError("Windows bridge is not connected.")

        request_id, frame = encode_request(command, params)
        self._transport.write_all(frame)

        header = self._transport.read_exact(4)
        (length,) = struct.unpack("<I", header)
        if length <= 0 or length > MAX_RESPONSE_BYTES:
            raise BridgeError(
                "INVALID_RESPONSE",
                f"Invalid bridge response length: {length} bytes.",
            )

        body = self._transport.read_exact(length)
        response = decode_response(body)
        if response.request_id != request_id:
            raise BridgeError(
                "INVALID_RESPONSE",
                f"Mismatched request_id (expected {request_id}, got {response.request_id}).",
            )
        return response

    def _update_cached_state_locked(self, command: str, response: IpcResponse) -> None:
        if not response.ok or not isinstance(response.data, dict):
            return
        if command == "get_status":
            self._bridge_version = response.data.get("version") or self._bridge_version
            self._capture_active = bool(response.data.get("screen_capture_active", False))
            self._wgc_supported = bool(
                response.data.get("windows_graphics_capture_supported", False)
            )
        elif command == "ping":
            self._bridge_version = response.data.get("version") or self._bridge_version
        elif command == "start_capture_session":
            self._capture_active = bool(response.data.get("is_active", True))
        elif command == "stop_capture_session":
            self._capture_active = bool(response.data.get("screen_capture_active", False))

    @staticmethod
    def _raise_if_error(response: IpcResponse) -> None:
        if not response.ok:
            raise BridgeError(
                response.error_code or "BRIDGE_ERROR",
                response.error_message or "Windows bridge command failed.",
            )
