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

export type NavSection = 'workspace' | 'activity' | 'models' | 'safety' | 'settings';

export type ConnectionState = 'connecting' | 'connected' | 'disconnected';

export interface SkywinPreloadBridge {
  getHealth: () => Promise<ApiResult<HealthResponse>>;
  getAgentStatus: () => Promise<ApiResult<AgentStatusResponse>>;
  listTasks: () => Promise<ApiResult<TaskHistoryItem[]>>;
  submitTask: (prompt: string, sessionId?: string) => Promise<ApiResult<TaskResponse>>;
  pauseAgent: () => Promise<ApiResult<ControlActionResponse>>;
  resumeAgent: () => Promise<ApiResult<ControlActionResponse>>;
  stopAgent: () => Promise<ApiResult<ControlActionResponse>>;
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
