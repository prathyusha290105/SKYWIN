export type AgentState = 'idle' | 'running' | 'paused' | 'stopping' | 'error';

export type TaskStatus =
  | 'accepted'
  | 'queued'
  | 'paused'
  | 'stopped'
  | 'completed'
  | 'failed';

export interface ModelsReadiness {
  llm: boolean;
  vision: boolean;
  speech_stt: boolean;
  speech_tts: boolean;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
  bind_host: string;
  local_only: boolean;
  bridge_connected: boolean;
  models_loaded: ModelsReadiness;
  timestamp: string;
}

export interface AgentStatusResponse {
  state: AgentState;
  active_task_id: string | null;
  uptime_seconds: number;
  task_count: number;
  screen_capture_active: boolean;
  windows_bridge_connected: boolean;
  models_loaded: ModelsReadiness;
  local_only: boolean;
  is_placeholder_runtime: boolean;
  message: string;
  timestamp: string;
}

export interface TaskResponse {
  task_id: string;
  session_id: string;
  status: TaskStatus;
  is_placeholder: boolean;
  message: string;
  received_prompt: string;
  agent_state: AgentState;
  received_at: string;
}

export interface TaskHistoryItem {
  task_id: string;
  session_id: string;
  prompt: string;
  status: TaskStatus;
  is_placeholder: boolean;
  response_message: string;
  received_at: string;
}

export interface ControlActionResponse {
  action: string;
  state: AgentState;
  message: string;
  timestamp: string;
}

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
  latencyMs?: number;
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  electronVersion: string;
  chromeVersion: string;
  nodeVersion: string;
  backendUrl: string;
  security: {
    contextIsolation: boolean;
    nodeIntegration: boolean;
    sandbox: boolean;
    localOnly: boolean;
  };
}

export type MessageRole = 'user' | 'assistant' | 'system' | 'error';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  taskId?: string;
  status?: TaskStatus;
  isPlaceholder?: boolean;
}

export type NavSection = 'workspace' | 'perception' | 'activity' | 'models' | 'safety' | 'settings';

export type ConnectionState = 'connecting' | 'connected' | 'disconnected';

export interface ScreenBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface WindowInfo {
  handle: number;
  handle_hex: string;
  title: string;
  process_name: string;
  process_id: number;
  is_visible: boolean;
  is_minimized: boolean;
  is_active: boolean;
  bounds: ScreenBounds;
}

export interface MonitorInfo {
  handle: number;
  handle_hex: string;
  device_name: string;
  is_primary: boolean;
  bounds: ScreenBounds;
  work_area: ScreenBounds;
}

export interface BridgeStatusResponse {
  connected: boolean;
  pipe_name: string;
  pipe_path: string;
  bridge_version: string | null;
  screen_capture_active: boolean;
  wgc_supported: boolean;
  input_control_enabled: boolean;
  emergency_stop_active: boolean;
  active_capture_session_id: string | null;
  active_capture_target_type: string | null;
  active_capture_target_handle: string | null;
  active_capture_target_title: string | null;
  last_connected_at: string | null;
  last_error: string | null;
  read_only: boolean;
  timestamp: string;
}

export interface WindowListResponse {
  windows: WindowInfo[];
  active_window: WindowInfo | null;
  count: number;
  timestamp: string;
}

export interface MonitorListResponse {
  monitors: MonitorInfo[];
  count: number;
  timestamp: string;
}

export interface CaptureSessionResponse {
  session_id: string;
  target_type: 'window' | 'monitor';
  target_handle: number;
  target_handle_hex: string;
  target_title: string;
  is_active: boolean;
  started_at: string;
}

export interface CaptureStopResponse {
  stopped: boolean;
  screen_capture_active: boolean;
  timestamp: string;
}

export interface CaptureFrameMetadata {
  width: number;
  height: number;
  pixel_format: string;
  mime_type: string;
  target_type: string;
  target_handle: number;
  target_handle_hex: string;
  target_title: string;
  capture_method: string;
  byte_length: number;
  captured_at: string;
}

export interface CaptureFrameResponse {
  metadata: CaptureFrameMetadata;
  image_base64: string;
  session_id: string | null;
}

export interface SkywinPreloadBridge {
  getHealth: () => Promise<ApiResult<HealthResponse>>;
  getAgentStatus: () => Promise<ApiResult<AgentStatusResponse>>;
  listTasks: () => Promise<ApiResult<TaskHistoryItem[]>>;
  submitTask: (prompt: string, sessionId?: string) => Promise<ApiResult<TaskResponse>>;
  pauseAgent: () => Promise<ApiResult<ControlActionResponse>>;
  resumeAgent: () => Promise<ApiResult<ControlActionResponse>>;
  stopAgent: () => Promise<ApiResult<ControlActionResponse>>;
  getBridgeStatus: () => Promise<ApiResult<BridgeStatusResponse>>;
  connectBridge: () => Promise<ApiResult<BridgeStatusResponse>>;
  disconnectBridge: () => Promise<ApiResult<BridgeStatusResponse>>;
  listWindows: () => Promise<ApiResult<WindowListResponse>>;
  listMonitors: () => Promise<ApiResult<MonitorListResponse>>;
  startCaptureSession: (
    targetType: 'window' | 'monitor',
    targetHandle: number | string,
    userActivated: boolean
  ) => Promise<ApiResult<CaptureSessionResponse>>;
  stopCaptureSession: () => Promise<ApiResult<CaptureStopResponse>>;
  captureFrame: (
    targetType?: 'window' | 'monitor',
    targetHandle?: number | string,
    userActivated?: boolean
  ) => Promise<ApiResult<CaptureFrameResponse>>;
  getAppInfo: () => Promise<AppInfo>;
  windowMinimize: () => Promise<void>;
  windowToggleMaximize: () => Promise<boolean>;
  windowClose: () => Promise<void>;
  isWindowMaximized: () => Promise<boolean>;
  onWindowStateChange: (callback: (state: { isMaximized: boolean }) => void) => () => void;
}

declare global {
  interface Window {
    skywin?: SkywinPreloadBridge;
  }
}
