# SKYWIN Windows Bridge IPC Protocol (`v1.0`)

Local, read-only named-pipe protocol connecting the Python FastAPI backend (`services/agent`) to the C#/.NET 10 Windows bridge (`windows/bridge`).

## Transport & Security

- **Pipe Path:** `\\.\pipe\skywin-bridge-v1` (configurable via `--pipe-name` or `SKYWIN_BRIDGE_PIPE_NAME`).
- **Pipe Name Validation:** `^[a-zA-Z0-9._-]{3,64}$` (rejects path separators and remote server prefixes).
- **Access Control:**
  - Explicit `PipeSecurity` ACL granting `ReadWrite | CreateNewInstance` **only** to the current Windows user SID (`WindowsIdentity.GetCurrent().User`).
  - Explicit `Deny` rule for `WellKnownSidType.NetworkSid`.
  - `maxNumberOfServerInstances = 1` (single local client session with automatic re-listen on disconnect).
- **Framing:** `PipeTransmissionMode.Byte` with a **4-byte little-endian unsigned length prefix** followed by UTF-8 JSON bytes.
  - Max request size: `64 KB`
  - Max response size: `32 MB`

## Envelopes

### Request

```json
{
  "protocol_version": "1.0",
  "request_id": "req_a1b2c3d4e5f6",
  "command": "enumerate_windows",
  "params": {}
}
```

### Success Response

```json
{
  "protocol_version": "1.0",
  "request_id": "req_a1b2c3d4e5f6",
  "ok": true,
  "data": {},
  "error": null,
  "timestamp": "2026-12-19T14:50:00Z"
}
```

### Error Response

```json
{
  "protocol_version": "1.0",
  "request_id": "req_a1b2c3d4e5f6",
  "ok": false,
  "data": null,
  "error": {
    "code": "WINDOW_MINIMIZED",
    "message": "Window 0x1234 is minimized and cannot be captured until restored."
  },
  "timestamp": "2026-12-19T14:50:00Z"
}
```

## Allowlisted Commands (Phase 2 — Strictly Read-Only)

Any command outside this list returns `UNKNOWN_COMMAND`. Mouse/keyboard injection and shell execution are not exposed.

| Command | Params | Description |
|---|---|---|
| `ping` | `{}` | Liveness check returning `pong`, `version`, and `read_only: true`. |
| `get_status` | `{}` | Bridge connection, capture session, WGC support, and emergency-stop state. |
| `enumerate_windows` | `{}` | Lists visible, uncloaked, titled top-level windows with bounds, PID, process name, and active flag. |
| `enumerate_monitors` | `{}` | Lists display monitors with physical bounds, work area, and primary flag. |
| `start_capture_session` | `target_type` (`window`/`monitor`), `target_handle`, `user_activated` (`true`) | Explicitly starts a capture session. Rejected if `user_activated` is not `true` or emergency stop is active. |
| `stop_capture_session` | `{}` | Stops the active capture session and clears session state. |
| `capture_frame` | optional `target_type`, `target_handle`, `user_activated` | Captures a single PNG frame via Windows Graphics Capture and returns base64 PNG + metadata. |

## Standard Error Codes

| Code | Meaning |
|---|---|
| `INVALID_REQUEST` | Malformed JSON, missing required field, invalid handle, or missing `user_activated=true`. |
| `UNSUPPORTED_PROTOCOL` | `protocol_version` does not match `"1.0"`. |
| `UNKNOWN_COMMAND` | Command is not in the read-only allowlist. |
| `WINDOW_NOT_FOUND` | Window handle no longer exists or closed before capture completed. |
| `WINDOW_MINIMIZED` | Target window is minimized (`IsIconic`) and cannot be captured until restored. |
| `MONITOR_NOT_FOUND` | Monitor handle is invalid or disconnected. |
| `CAPTURE_NOT_ACTIVE` | `capture_frame` called with no active session and no `user_activated=true`. |
| `CAPTURE_UNSUPPORTED` | `GraphicsCaptureSession.IsSupported()` returned `false` in the current session. |
| `CAPTURE_FAILED` | Direct3D11/WGC frame acquisition or PNG encoding failed or timed out. |
| `EMERGENCY_STOP_ACTIVE` | Emergency stop latch is triggered. |
| `RESPONSE_TOO_LARGE` | Serialized response exceeded `32 MB`. |
| `INTERNAL_ERROR` | Unexpected bridge exception. |

## Windows API Compatibility Notes

- **Target Framework:** `net10.0-windows10.0.19041.0` (Windows 10 2004+ / Windows 11).
- **DPI Scaling:** Bridge opts into `DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2` at startup so window/monitor bounds and captured frame sizes reflect physical pixels.
- **Capture Border:** `GraphicsCaptureSession.IsBorderRequired` (added in Windows 11 build 22000) is intentionally not suppressed so the OS displays its native capture indicator alongside SKYWIN's in-app banner.
- **Non-interactive / Session 0:** `GraphicsCaptureSession.IsSupported()` may return `false` or frame arrival may time out in headless, locked, or RDP-disconnected sessions.
- **Protected / DRM Windows:** Content protected by Windows display protection APIs may capture as blank or fail.
