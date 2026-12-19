# SKYWIN

**SKYWIN** is a full-scale, **fully local AI desktop agent for Windows 10/11**.

All AI inference, perception, planning, memory, and control execute locally on the user's PC with **zero dependency on hosted cloud AI APIs**.

> **Current Status: Phase 1 — Project Foundation**
>
> The Electron desktop app, FastAPI local backend, and C#/.NET Windows bridge scaffold are in place and wired over `127.0.0.1`. Local AI models, desktop capture, and OS automation are intentionally **not** implemented yet — task submissions return clearly labeled placeholder responses.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Desktop UI** (`apps/desktop`) | Electron 33, React 18, TypeScript, Vite 6, Tailwind CSS 3 |
| **Local Agent Backend** (`services/agent`) | Python 3.11+, FastAPI, Pydantic v2, pydantic-settings, Uvicorn |
| **Windows Native Bridge** (`windows/bridge`) | C# / .NET 8 (`net8.0-windows10.0.19041.0`) — scaffold only |
| **Local Model Storage** (`models/`) | Reserved for local LLM, Vision, and Speech (STT/TTS) weights |

---

## Directory Structure

```text
SKYWIN/
├── apps/
│   └── desktop/
│       ├── electron/          # Electron main process, preload bridge, localhost client
│       ├── src/
│       │   ├── components/    # TitleBar, Sidebar, StatusBar, ConversationView, Composer, ReadinessPanel
│       │   ├── pages/         # Workspace, Settings, Activity Log & planned views
│       │   ├── hooks/         # Backend health/status polling hook
│       │   ├── services/      # Typed API layer using window.skywin preload bridge
│       │   ├── store/         # React context store for app state
│       │   ├── styles/        # Tailwind CSS theme and desktop styles
│       │   └── types/         # Shared TypeScript interfaces
│       └── package.json
├── services/
│   └── agent/
│       ├── app/
│       │   ├── api/           # FastAPI routes (/health, /api/v1/status, /api/v1/tasks, control)
│       │   ├── agent/         # Placeholder runtime + Planner/Executor interfaces
│       │   ├── models/        # Pydantic schemas + local model provider interfaces
│       │   ├── tools/         # Future risk-classified ToolRegistry foundation
│       │   ├── memory/        # Future local MemoryStore interface
│       │   ├── safety/        # SafetyPolicy and emergency stop latch
│       │   └── config/        # Loopback-enforced settings and structured logging
│       ├── tests/             # pytest API & safety tests
│       └── requirements.txt
├── windows/
│   └── bridge/                # C#/.NET 8 scaffold (WGC, UIA, window enum, guarded input, emergency stop)
├── models/                    # Git-ignored directories for local llm/vision/speech weights
├── tests/                     # Reserved for cross-layer integration tests
├── docs/                      # Architecture and design documentation
├── scripts/                   # PowerShell setup and dev launcher scripts
├── .gitignore
├── README.md
└── LICENSE
```

---

## Security Posture

- **Electron `contextIsolation: true`**, **`nodeIntegration: false`**, **`sandbox: true`**.
- Narrow, allowlisted `window.skywin` preload bridge — no raw `ipcRenderer`, filesystem, or arbitrary shell execution exposed to the renderer.
- Strict Content Security Policy and blocked unexpected navigation/popups.
- Python backend validates its bind host and refuses non-loopback addresses (`127.0.0.1` / `localhost` / `::1` only).
- No cloud AI SDKs and no credentials stored in source code.
- Windows bridge input execution is strictly disabled in Phase 1.

---

## Prerequisites

- **Windows 10/11**
- **Node.js 20+** and **npm**
- **Python 3.11+** (tested on Python 3.14)
- **.NET 8 SDK** *(optional for Phase 1; required to build `windows/bridge`)*

---

## Installation

From the repository root in PowerShell:

### Option A: Automated setup script

```powershell
.\scripts\setup.ps1
```

### Option B: Manual setup

**1. Python backend**

```powershell
cd services/agent
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**2. Desktop application**

```powershell
cd apps/desktop
npm install
```

**3. Windows bridge (requires .NET 8 SDK)**

```powershell
cd windows/bridge
dotnet build
```

---

## Development Commands

Start the **Python backend** and **Electron desktop app** in two separate PowerShell terminals:

**Terminal 1 — Local Python Backend (`http://127.0.0.1:8765`)**

```powershell
.\scripts\dev-backend.ps1
```

Or manually:

```powershell
cd services/agent
.\.venv\Scripts\python.exe -m app.main
```

**Terminal 2 — Electron Desktop App**

```powershell
.\scripts\dev-desktop.ps1
```

Or manually:

```powershell
cd apps/desktop
npm run dev
```

### Build & Test Commands

**Backend tests**

```powershell
cd services/agent
.\.venv\Scripts\python.exe -m pytest -v
```

**Desktop typecheck & production build**

```powershell
cd apps/desktop
npm run build
```

**Run built Electron app (with backend already running)**

```powershell
cd apps/desktop
npm start
```

---

## Local Backend API (Phase 1)

Base URL: `http://127.0.0.1:8765`

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service liveness, loopback binding check, and readiness flags |
| `GET` | `/api/v1/status` | Agent state, uptime, task count, and subsystem status |
| `POST` | `/api/v1/tasks` | Submit a task (returns a clearly marked placeholder response) |
| `GET` | `/api/v1/tasks` | List tasks received in the current session |
| `POST` | `/api/v1/agent/pause` | Pause the agent runtime |
| `POST` | `/api/v1/agent/resume` | Resume the agent runtime |
| `POST` | `/api/v1/agent/stop` | Trigger the emergency-stop latch |

Interactive API docs are available locally when the backend is running at `http://127.0.0.1:8765/docs`.

---

## Current Implementation Status

- [x] Modular project structure and local-only configuration.
- [x] Electron + React + TypeScript + Vite + Tailwind desktop companion shell.
- [x] Hardened Electron main/preload IPC bridge (`contextIsolation`, `sandbox`, no `nodeIntegration`).
- [x] Local FastAPI backend bound to `127.0.0.1:8765` with health, status, task intake, and pause/resume/stop controls.
- [x] Live health monitoring, offline error handling, placeholder task display, and session activity log.
- [x] C#/.NET 8 Windows bridge project scaffold with safe stubbed interfaces.
- [ ] Local LLM, Vision, and Speech runtime integration.
- [ ] Windows Graphics Capture and UI Automation implementation.
- [ ] Guarded mouse/keyboard input execution and global emergency-stop hotkey.
- [ ] Persistent local memory, planning engine, and human approval workflows.

See [docs/architecture.md](docs/architecture.md) for system boundaries and design details.
