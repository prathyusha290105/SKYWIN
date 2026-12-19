# SKYWIN Architecture Overview (Phase 1)

SKYWIN is organized as three decoupled local processes communicating strictly over localhost or local OS IPC:

```text
┌──────────────────────────────┐
│   Electron Renderer (React)  │  (sandboxed, no Node.js, no cloud APIs)
└──────────────┬───────────────┘
               │ typed contextBridge (window.skywin)
┌──────────────▼───────────────┐
│   Electron Main Process      │  (strict loopback URL validation)
└──────────────┬───────────────┘
               │ HTTP on 127.0.0.1:8765
┌──────────────▼───────────────┐
│  Python FastAPI Agent Core   │  (runtime, safety policy, model/tool interfaces)
└──────────────┬───────────────┘
               │ (planned: local named pipe IPC)
┌──────────────▼───────────────┐
│   C#/.NET Windows Bridge     │  (Phase 1 scaffold: WGC, UIA, window enum, e-stop)
└──────────────────────────────┘
```

## Key Design Principles

1. **Local-Only Execution** — All backend configuration validators reject non-loopback hosts, and zero hosted AI SDKs are included.
2. **Defense in Depth** — Electron runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. Renderer never calls arbitrary shell commands or raw IPC channels.
3. **Explicit Safety Gates** — `SafetyPolicy` (Python) and `EmergencyStopService` (C#) establish a default-deny, stop-first contract before real desktop control is introduced.
4. **Honest Incrementalism** — Phase 1 stubs clearly identify themselves as placeholders (`is_placeholder: true`, `DisabledInputControlService`).
