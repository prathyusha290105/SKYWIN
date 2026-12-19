import type {
  AgentStatusResponse,
  ApiResult,
  AppInfo,
  BridgeStatusResponse,
  CaptureFrameResponse,
  CaptureSessionResponse,
  CaptureStopResponse,
  ControlActionResponse,
  HealthResponse,
  MonitorListResponse,
  TaskHistoryItem,
  TaskResponse,
  WindowListResponse,
} from '../types/skywin';

const FALLBACK_BACKEND_URL = 'http://127.0.0.1:8765';

async function fallbackFetch<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`${FALLBACK_BACKEND_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      let message = `Backend responded with HTTP ${response.status}`;
      try {
        const body = (await response.json()) as { detail?: unknown };
        if (typeof body?.detail === 'string') {
          message = body.detail;
        }
      } catch {
        // Ignore non-JSON error bodies.
      }
      return { ok: false, statusCode: response.status, latencyMs, error: message };
    }

    const data = (await response.json()) as T;
    return { ok: true, data, statusCode: response.status, latencyMs };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      error:
        error instanceof Error
          ? `Backend unavailable at ${FALLBACK_BACKEND_URL}: ${error.message}`
          : `Backend unavailable at ${FALLBACK_BACKEND_URL}.`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export const isElectronRuntime = (): boolean => Boolean(window.skywin);

export const skywinApi = {
  getHealth(): Promise<ApiResult<HealthResponse>> {
    if (window.skywin) return window.skywin.getHealth();
    return fallbackFetch<HealthResponse>('/health', { method: 'GET' });
  },

  getAgentStatus(): Promise<ApiResult<AgentStatusResponse>> {
    if (window.skywin) return window.skywin.getAgentStatus();
    return fallbackFetch<AgentStatusResponse>('/api/v1/status', { method: 'GET' });
  },

  listTasks(): Promise<ApiResult<TaskHistoryItem[]>> {
    if (window.skywin) return window.skywin.listTasks();
    return fallbackFetch<TaskHistoryItem[]>('/api/v1/tasks', { method: 'GET' });
  },

  submitTask(prompt: string, sessionId?: string): Promise<ApiResult<TaskResponse>> {
    if (window.skywin) return window.skywin.submitTask(prompt, sessionId);
    return fallbackFetch<TaskResponse>('/api/v1/tasks', {
      method: 'POST',
      body: JSON.stringify({
        prompt: prompt.trim(),
        session_id: sessionId ?? null,
        metadata: { source: 'skywin-web-dev' },
      }),
    });
  },

  pauseAgent(): Promise<ApiResult<ControlActionResponse>> {
    if (window.skywin) return window.skywin.pauseAgent();
    return fallbackFetch<ControlActionResponse>('/api/v1/agent/pause', { method: 'POST' });
  },

  resumeAgent(): Promise<ApiResult<ControlActionResponse>> {
    if (window.skywin) return window.skywin.resumeAgent();
    return fallbackFetch<ControlActionResponse>('/api/v1/agent/resume', { method: 'POST' });
  },

  stopAgent(): Promise<ApiResult<ControlActionResponse>> {
    if (window.skywin) return window.skywin.stopAgent();
    return fallbackFetch<ControlActionResponse>('/api/v1/agent/stop', { method: 'POST' });
  },

  getBridgeStatus(): Promise<ApiResult<BridgeStatusResponse>> {
    if (window.skywin) return window.skywin.getBridgeStatus();
    return fallbackFetch<BridgeStatusResponse>('/api/v1/bridge/status', { method: 'GET' });
  },

  connectBridge(): Promise<ApiResult<BridgeStatusResponse>> {
    if (window.skywin) return window.skywin.connectBridge();
    return fallbackFetch<BridgeStatusResponse>('/api/v1/bridge/connect', { method: 'POST' });
  },

  disconnectBridge(): Promise<ApiResult<BridgeStatusResponse>> {
    if (window.skywin) return window.skywin.disconnectBridge();
    return fallbackFetch<BridgeStatusResponse>('/api/v1/bridge/disconnect', { method: 'POST' });
  },

  listWindows(): Promise<ApiResult<WindowListResponse>> {
    if (window.skywin) return window.skywin.listWindows();
    return fallbackFetch<WindowListResponse>('/api/v1/perception/windows', { method: 'GET' });
  },

  listMonitors(): Promise<ApiResult<MonitorListResponse>> {
    if (window.skywin) return window.skywin.listMonitors();
    return fallbackFetch<MonitorListResponse>('/api/v1/perception/monitors', { method: 'GET' });
  },

  startCaptureSession(
    targetType: 'window' | 'monitor',
    targetHandle: number | string,
    userActivated: boolean
  ): Promise<ApiResult<CaptureSessionResponse>> {
    if (window.skywin) {
      return window.skywin.startCaptureSession(targetType, targetHandle, userActivated);
    }
    return fallbackFetch<CaptureSessionResponse>('/api/v1/perception/capture/start', {
      method: 'POST',
      body: JSON.stringify({
        target_type: targetType,
        target_handle: targetHandle,
        user_activated: userActivated,
      }),
    });
  },

  stopCaptureSession(): Promise<ApiResult<CaptureStopResponse>> {
    if (window.skywin) return window.skywin.stopCaptureSession();
    return fallbackFetch<CaptureStopResponse>('/api/v1/perception/capture/stop', {
      method: 'POST',
    });
  },

  captureFrame(
    targetType?: 'window' | 'monitor',
    targetHandle?: number | string,
    userActivated: boolean = false
  ): Promise<ApiResult<CaptureFrameResponse>> {
    if (window.skywin) {
      return window.skywin.captureFrame(targetType, targetHandle, userActivated);
    }
    return fallbackFetch<CaptureFrameResponse>('/api/v1/perception/capture/frame', {
      method: 'POST',
      body: JSON.stringify({
        target_type: targetType ?? null,
        target_handle: targetHandle ?? null,
        user_activated: userActivated,
      }),
    });
  },

  getAppInfo(): Promise<AppInfo> {
    if (window.skywin) return window.skywin.getAppInfo();
    return Promise.resolve({
      name: 'SKYWIN',
      version: '0.1.0',
      platform: 'browser-dev',
      electronVersion: 'N/A (browser preview)',
      chromeVersion: 'N/A',
      nodeVersion: 'N/A',
      backendUrl: FALLBACK_BACKEND_URL,
      security: {
        contextIsolation: false,
        nodeIntegration: false,
        sandbox: true,
        localOnly: true,
      },
    });
  },
};
