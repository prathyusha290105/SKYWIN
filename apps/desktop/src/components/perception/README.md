# SKYWIN Desktop Perception UI Module

Independent, reusable React + TypeScript + Tailwind CSS components for Windows desktop screen monitoring inside SKYWIN.

This module performs **zero** direct OS calls, **zero** screen capture, and **zero** cloud API requests. All monitor lists, window descriptors, frame URLs, and capture metadata are passed in via props so the local Python backend (backed by `windows/bridge`) can be connected later without rewriting the UI.

## Files & Components

| File | Purpose |
|---|---|
| `types.ts` | Strong TypeScript interfaces aligned with `windows/bridge/Contracts/BridgeContracts.cs`. |
| `mockData.ts` | Clearly labeled **development-only** fixtures (`MOCK_MONITORS`, `MOCK_WINDOWS`, `MOCK_ERROR`, `createMockMetadata`). |
| `PerceptionPanel.tsx` | Main composite layout uniting source selectors, controls, preview panel, and metadata inspector. |
| `MonitorSelector.tsx` | Selectable list of physical displays with resolution, refresh rate, DPI scale, and primary indicator. |
| `WindowSelector.tsx` | Searchable open-window selector with minimized-window toggle, PID, process name, and handle. |
| `ScreenPreviewPanel.tsx` | 16:9 viewport displaying real `previewImageUrl` frames (with error fallback) or a clearly labeled dev schematic, plus loading, empty, disconnected, paused, and error states. |
| `CaptureControls.tsx` | `Start Capture`, `Pause Capture` / `Resume Capture`, `Stop Capture`, and refresh buttons. |
| `CaptureStatusBadge.tsx` | Live status indicator combining color, icon, and text label (`Idle`, `Starting`, `Live Capture`, `Paused`, `Stopping`, `Disconnected`, `Capture Error`). |
| `SelectionMetadata.tsx` | Tabular-numeral inspection panels for selected window/monitor details and resolution/capture metadata. |
| `PerceptionPreview.tsx` | Interactive dev harness with scenario toggles (`Active`, `Paused`, `Idle / Ready`, `Loading`, `Empty`, `Disconnected`, `Error`). |
| `index.ts` | Barrel exports for all components, types, and mock fixtures. |

## Core Props (`PerceptionPanelProps`)

### State (`PerceptionSnapshot`)

- `connectionState`: `'connected' | 'connecting' | 'disconnected'`
- `captureState`: `'idle' | 'starting' | 'active' | 'paused' | 'stopping' | 'error'`
- `isLoading`: `boolean`
- `isMockData`: `boolean` — set to `false` once wired to the real Python backend.
- `monitors`: `MonitorDescriptor[]`
- `windows`: `WindowDescriptor[]`
- `selectedTarget`: `CaptureTarget | null` (`{ kind: 'monitor' | 'window', id: string }`)
- `previewImageUrl?`: `string | null` — local blob URL, object URL, or loopback image endpoint from the backend. Leave `null` when inactive.
- `metadata`: `CaptureFrameMetadata | null`
- `error`: `PerceptionError | null`
- `lastRefreshedAt?`: `string | null`

### Callbacks (`PerceptionActions`)

- `onSelectMonitor(monitorId: string)`
- `onSelectWindow(windowHandle: string)`
- `onStartCapture(target: CaptureTarget)`
- `onPauseCapture()`
- `onResumeCapture()`
- `onStopCapture()`
- `onRefreshSources()`
- `onRetryConnection?()`

## Data Structure Notes

- **`WindowDescriptor.handle`** is typed as `string` (e.g. `"0x001A08F2"`) so 64-bit Windows `HWND` values never lose precision in JavaScript.
- **`MonitorDescriptor.bounds` / `WindowDescriptor.bounds`** use `{ x, y, width, height }` in physical desktop pixels.
- **`CaptureFrameMetadata`** mirrors `Skywin.Bridge.Contracts.CaptureFrameMetadata` (`width`, `height`, `pixelFormat`, `capturedAt`) with optional UI counters (`fps`, `frameIndex`, `byteSize`, `captureLatencyMs`, `captureMethod`).

## Integration Requirements

When connecting to the real SKYWIN local backend:

1. **Electron preload bridge**: Expose allowlisted IPC methods on `window.skywin` (keep `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) that call loopback-only endpoints on the Python FastAPI service (`127.0.0.1`).
2. **Suggested backend endpoints**:
   - `GET /api/v1/perception/sources` → `{ monitors, windows }`
   - `POST /api/v1/perception/capture/start` (`{ kind, id }`)
   - `POST /api/v1/perception/capture/pause`
   - `POST /api/v1/perception/capture/resume`
   - `POST /api/v1/perception/capture/stop`
   - `GET /api/v1/perception/frame` (loopback PNG/WebP stream or latest frame) + metadata event
3. **Preview image security**: Ensure frames stay strictly local (object URLs from fetched blobs or `http://127.0.0.1:8765/...`). If using `blob:` URLs, update the renderer CSP `img-src` to allow `blob:`.
4. **Replace mock data**: Stop importing `mockData.ts` and pass `isMockData={false}` once live responses are wired into a container component.

## Local Component Preview

To preview the module in isolation during development, render `PerceptionPreview`:

```tsx
import { PerceptionPreview } from './components/perception';

// Temporary dev preview mount:
export default PerceptionPreview;
```
