/**
 * Strong TypeScript contracts for the SKYWIN Desktop Perception UI module.
 *
 * Field shapes are aligned with:
 * - windows/bridge/Contracts/BridgeContracts.cs (WindowDescriptor, CaptureFrameMetadata)
 * - Future local Python FastAPI perception endpoints
 *
 * Pure UI types only — zero OS, Electron, or cloud API dependencies.
 */

export type CaptureState =
  | 'idle'
  | 'starting'
  | 'active'
  | 'paused'
  | 'stopping'
  | 'error';

export type PerceptionConnectionState = 'connected' | 'connecting' | 'disconnected';

export type CaptureTargetKind = 'monitor' | 'window';

export type CapturePixelFormat = 'BGRA8' | 'RGBA8' | 'NV12' | 'RGB24';

export interface MonitorBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MonitorDescriptor {
  /** Stable identifier returned by the backend (e.g. display device key). */
  id: string;
  /** Zero-based or OS-assigned display index for user display. */
  index: number;
  /** Human-readable monitor label (e.g. "DELL U2723QE"). */
  name: string;
  /** True for the primary Windows display. */
  isPrimary: boolean;
  /** Physical pixel dimensions. */
  width: number;
  height: number;
  /** Virtual desktop origin coordinates. */
  bounds: MonitorBounds;
  /** Refresh rate in Hz (only populated when reported by backend). */
  refreshRateHz?: number;
  /** Windows DPI scale percentage (only populated when reported by backend). */
  scalePercent?: number;
}

/**
 * Mirrors Skywin.Bridge.Contracts.WindowDescriptor with optional geometry metadata.
 */
export interface WindowDescriptor {
  /** Hex HWND handle (e.g. "0x405CA") used as stable UI identifier. */
  handle: string;
  /** Window title bar text. */
  title: string;
  /** Executable / process name (e.g. "Code"). */
  processName: string;
  /** OS process identifier. */
  processId: number;
  /** True when the window is currently visible on desktop. */
  isVisible: boolean;
  /** True when the window is minimized to the taskbar. */
  isMinimized: boolean;
  /** True when the window is currently the active foreground window. */
  isActive?: boolean;
  /** Optional window bounds reported by the Windows bridge. */
  bounds?: MonitorBounds;
  /** Optional monitor ID containing the majority of the window. */
  monitorId?: string;
}

/**
 * Mirrors Skywin.Bridge.Contracts.CaptureFrameMetadata with UI-relevant counters.
 */
export interface CaptureFrameMetadata {
  width: number;
  height: number;
  pixelFormat: CapturePixelFormat;
  /** ISO-8601 UTC timestamp of the last captured frame. */
  capturedAt: string;
  /** Optional measured frames per second from the capture loop. */
  fps?: number;
  /** Optional monotonic frame sequence counter. */
  frameIndex?: number;
  /** Optional approximate frame payload size in bytes. */
  byteSize?: number;
  /** Optional backend capture latency in milliseconds. */
  captureLatencyMs?: number;
  /** Optional backend source descriptor (e.g. "Windows Graphics Capture"). */
  captureMethod?: string;
}

export interface PerceptionError {
  code: string;
  message: string;
  details?: string;
  timestamp?: string;
}

export interface CaptureTarget {
  kind: CaptureTargetKind;
  id: string;
}

export interface PerceptionSnapshot {
  connectionState: PerceptionConnectionState;
  captureState: CaptureState;
  isLoading: boolean;
  /** Explicitly indicates whether displayed data is dev-only mock data. */
  isMockData: boolean;
  monitors: MonitorDescriptor[];
  windows: WindowDescriptor[];
  selectedTarget: CaptureTarget | null;
  /**
   * Optional real frame URL (e.g. local blob URL, object URL, or loopback image URL)
   * supplied by the Python backend. Leave null/undefined when no live frame exists.
   */
  previewImageUrl?: string | null;
  metadata: CaptureFrameMetadata | null;
  error: PerceptionError | null;
  lastRefreshedAt?: string | null;
}

export interface PerceptionActions {
  onSelectMonitor: (monitorId: string) => void;
  onSelectWindow: (windowHandle: string) => void;
  onStartCapture: (target: CaptureTarget) => void | Promise<void>;
  onCaptureFrame?: () => void | Promise<void>;
  onPauseCapture?: () => void | Promise<void>;
  onResumeCapture?: () => void | Promise<void>;
  onStopCapture: () => void | Promise<void>;
  onRefreshSources: () => void | Promise<void>;
  onConnectBridge?: () => void | Promise<void>;
  onRetryConnection?: () => void | Promise<void>;
}

/**
 * Convenience shape for simulating distinct UI states in development previews.
 */
export type PreviewScenario =
  | 'ready'
  | 'active'
  | 'paused'
  | 'loading'
  | 'empty'
  | 'disconnected'
  | 'error';
