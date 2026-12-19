/**
 * Strict localhost-only HTTP client used by the Electron main process
 * to communicate with the local SKYWIN FastAPI backend.
 */

const ALLOWED_LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost']);
const DEFAULT_BACKEND_URL = 'http://127.0.0.1:8765';
const DEFAULT_TIMEOUT_MS = 5000;

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
  latencyMs?: number;
}

function resolveValidatedBaseUrl(): string {
  const raw = process.env.SKYWIN_BACKEND_URL?.trim() || DEFAULT_BACKEND_URL;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid SKYWIN_BACKEND_URL: ${raw}`);
  }

  if (parsed.protocol !== 'http:' || !ALLOWED_LOOPBACK_HOSTS.has(parsed.hostname)) {
    throw new Error(
      `Refusing non-local backend URL '${raw}'. SKYWIN enforces localhost-only backend communication.`
    );
  }

  return `${parsed.protocol}//${parsed.host}`;
}

export class LocalBackendClient {
  public readonly baseUrl: string;

  constructor() {
    this.baseUrl = resolveValidatedBaseUrl();
  }

  private async request<T>(
    path: string,
    options: RequestInit = {},
    timeoutMs: number = DEFAULT_TIMEOUT_MS
  ): Promise<ApiResult<T>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...options,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers ?? {}),
        },
      });
      const latencyMs = Date.now() - startedAt;

      if (!response.ok) {
        let errorMessage = `Backend responded with HTTP ${response.status}`;
        try {
          const body = (await response.json()) as { detail?: unknown };
          if (typeof body?.detail === 'string') {
            errorMessage = body.detail;
          }
        } catch {
          // Keep default HTTP status message.
        }
        return {
          ok: false,
          statusCode: response.status,
          latencyMs,
          error: errorMessage,
        };
      }

      const data = (await response.json()) as T;
      return { ok: true, data, statusCode: response.status, latencyMs };
    } catch (error) {
      const latencyMs = Date.now() - startedAt;
      if (error instanceof Error && error.name === 'AbortError') {
        return {
          ok: false,
          latencyMs,
          error: `Connection timed out after ${timeoutMs}ms (${this.baseUrl}).`,
        };
      }
      return {
        ok: false,
        latencyMs,
        error:
          error instanceof Error
            ? `Backend unavailable at ${this.baseUrl}: ${error.message}`
            : `Backend unavailable at ${this.baseUrl}.`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  public getHealth<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/health', { method: 'GET' });
  }

  public getAgentStatus<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/status', { method: 'GET' });
  }

  public listTasks<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/tasks', { method: 'GET' });
  }

  public submitTask<T>(prompt: string, sessionId?: string): Promise<ApiResult<T>> {
    const trimmed = prompt.trim();
    if (!trimmed) {
      return Promise.resolve({ ok: false, error: 'Task prompt cannot be empty.' });
    }
    return this.request<T>('/api/v1/tasks', {
      method: 'POST',
      body: JSON.stringify({
        prompt: trimmed,
        session_id: sessionId ?? null,
        metadata: { source: 'skywin-desktop' },
      }),
    });
  }

  public pauseAgent<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/agent/pause', { method: 'POST' });
  }

  public resumeAgent<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/agent/resume', { method: 'POST' });
  }

  public stopAgent<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/agent/stop', { method: 'POST' });
  }

  public getBridgeStatus<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/bridge/status', { method: 'GET' });
  }

  public connectBridge<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/bridge/connect', { method: 'POST' });
  }

  public disconnectBridge<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/bridge/disconnect', { method: 'POST' });
  }

  public listWindows<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/perception/windows', { method: 'GET' });
  }

  public listMonitors<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/perception/monitors', { method: 'GET' });
  }

  public startCaptureSession<T>(
    targetType: 'window' | 'monitor',
    targetHandle: number | string,
    userActivated: boolean
  ): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/perception/capture/start', {
      method: 'POST',
      body: JSON.stringify({
        target_type: targetType,
        target_handle: targetHandle,
        user_activated: userActivated,
      }),
    });
  }

  public stopCaptureSession<T>(): Promise<ApiResult<T>> {
    return this.request<T>('/api/v1/perception/capture/stop', { method: 'POST' });
  }

  public captureFrame<T>(
    targetType?: 'window' | 'monitor',
    targetHandle?: number | string,
    userActivated: boolean = false
  ): Promise<ApiResult<T>> {
    return this.request<T>(
      '/api/v1/perception/capture/frame',
      {
        method: 'POST',
        body: JSON.stringify({
          target_type: targetType ?? null,
          target_handle: targetHandle ?? null,
          user_activated: userActivated,
        }),
      },
      12000
    );
  }
}
