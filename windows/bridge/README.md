# SKYWIN Windows Bridge (`windows/bridge`)

C# / .NET 8 project scaffold for native Windows 10/11 desktop integration.

## Planned Capabilities

- **Windows Graphics Capture (`IScreenCaptureService`)** — Low-overhead local screen and window capture.
- **Windows UI Automation (`IUiAutomationService`)** — Structured accessibility tree inspection.
- **Guarded Input Control (`IInputControlService`)** — Approval-gated mouse and keyboard execution.
- **Window Enumeration (`IWindowEnumerator`)** — Safe enumeration of top-level desktop windows.
- **Emergency Stop (`EmergencyStopService`)** — Thread-safe stop latch wired to a future global hotkey and agent IPC channel.

## Phase 1 Safety Posture

- Desktop control is **strictly disabled** (`DisabledInputControlService`).
- No Win32 `SendInput` calls or global hooks are installed.
- Zero cloud AI or external telemetry packages are referenced.

## Build Prerequisite

Requires the **.NET 8 SDK** (`net8.0-windows10.0.19041.0`) on Windows 10/11:

```powershell
cd windows/bridge
dotnet build
dotnet run
```
