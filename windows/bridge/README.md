# SKYWIN Windows Bridge (`windows/bridge`)

C# / **.NET 10** (`net10.0-windows10.0.19041.0`) native Windows perception bridge.

## Implemented (Phase 2 — Read-Only)

- **Local Named-Pipe IPC (`Ipc/NamedPipeIpcServer.cs`, `Ipc/IpcCommandDispatcher.cs`)** — Length-prefixed JSON protocol (`v1.0`) restricted to the current Windows user SID (`\\.\pipe\skywin-bridge-v1`). See [docs/ipc-protocol.md](../../docs/ipc-protocol.md).
- **Window & Monitor Enumeration (`Services/Win32WindowEnumerator.cs`)** — Read-only Win32 enumeration of visible, uncloaked application windows and monitors (Per-Monitor DPI v2).
- **On-Demand Screen Capture (`Services/WindowsGraphicsCaptureService.cs`)** — Single-frame PNG capture via `Windows.Graphics.Capture` + Direct3D11 free-threaded frame pool with explicit capture sessions and cleanup.
- **Emergency Stop (`Services/EmergencyStopService.cs`)** — Thread-safe stop latch blocking capture when triggered.

## Safety Posture

- **Input control is strictly disabled** (`DisabledInputControlService`).
- **No mouse clicks, keyboard input, drag-and-drop, or arbitrary command execution.**
- **Zero external NuGet dependencies** and zero cloud AI SDKs.

## Build & Run

Requires **.NET 10 SDK** on Windows 10 (2004+) / Windows 11:

```powershell
cd windows/bridge
dotnet build
dotnet run
```

Or from the repo root:

```powershell
.\scripts\dev-bridge.ps1
```
