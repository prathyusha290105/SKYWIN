import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AgentState = 'idle' | 'running' | 'paused' | 'stopping' | 'error';
type TaskStatus = 'accepted' | 'queued' | 'paused' | 'stopped' | 'completed' | 'failed';

interface TaskHistoryItem {
  task_id: string;
  session_id: string;
  prompt: string;
  status: TaskStatus;
  is_placeholder: boolean;
  response_message: string;
  received_at: string;
}

const APP_NAME = 'SKYWIN Agent Service';
const APP_VERSION = '0.1.0';
const ENVIRONMENT = process.env.NODE_ENV === 'production' ? 'production' : 'development';
const PORT = 3000;
const HOST = '0.0.0.0';
const DESKTOP_ROOT = path.resolve(__dirname, 'apps', 'desktop');
const DESKTOP_DIST = path.resolve(DESKTOP_ROOT, 'dist');

// In-memory Phase 1 runtime mirroring services/agent/app/agent/runtime.py
const startedAtMs = Date.now();
let agentState: AgentState = 'idle';
let activeTaskId: string | null = null;
let emergencyStopActive = false;
const tasks: TaskHistoryItem[] = [];

const MODELS_READINESS = {
  llm: false,
  vision: false,
  speech_stt: false,
  speech_tts: false,
};

const STATE_MESSAGES: Record<AgentState, string> = {
  idle: 'Placeholder runtime ready. Local AI models and desktop bridge are not connected yet.',
  paused: 'Agent runtime is paused. New tasks will be acknowledged as paused.',
  stopping: 'Stop requested. No active desktop actions are running.',
  running: 'Task runtime active.',
  error: 'Agent runtime encountered an error.',
};

const utcNow = (): string => new Date().toISOString();

const app = express();
app.use(express.json({ limit: '1mb' }));

// GET /health — mirrors services/agent/app/api/routes.py
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: APP_NAME,
    version: APP_VERSION,
    environment: ENVIRONMENT,
    bind_host: '127.0.0.1',
    local_only: true,
    bridge_connected: false,
    models_loaded: MODELS_READINESS,
    timestamp: utcNow(),
  });
});

// GET /api/v1/status — mirrors services/agent/app/api/routes.py
app.get('/api/v1/status', (_req, res) => {
  const uptimeSeconds = Math.round(Math.max(0, (Date.now() - startedAtMs) / 1000) * 100) / 100;
  res.json({
    state: agentState,
    active_task_id: activeTaskId,
    uptime_seconds: uptimeSeconds,
    task_count: tasks.length,
    screen_capture_active: false,
    windows_bridge_connected: false,
    models_loaded: MODELS_READINESS,
    local_only: true,
    is_placeholder_runtime: true,
    message: STATE_MESSAGES[agentState],
    timestamp: utcNow(),
  });
});

// POST /api/v1/tasks — mirrors services/agent/app/api/routes.py (202 Accepted)
app.post('/api/v1/tasks', (req, res) => {
  const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt : '';
  const prompt = rawPrompt.trim();

  if (!prompt) {
    res.status(422).json({
      detail: 'Task prompt cannot be empty or whitespace only.',
    });
    return;
  }

  if (prompt.length > 8000) {
    res.status(422).json({
      detail: 'Task prompt must be 8000 characters or fewer.',
    });
    return;
  }

  const rawSessionId = typeof req.body?.session_id === 'string' ? req.body.session_id.trim() : '';
  const sessionId = rawSessionId || `session_${crypto.randomBytes(4).toString('hex')}`;
  const taskId = `task_${crypto.randomBytes(6).toString('hex')}`;
  const receivedAt = utcNow();

  const isPausedOrStopped = agentState === 'paused' || emergencyStopActive;
  const status: TaskStatus = isPausedOrStopped ? 'paused' : 'accepted';
  const message = isPausedOrStopped
    ? 'Placeholder response (Phase 1): Task received while SKYWIN is paused. No AI model inference or desktop actions were performed.'
    : 'Placeholder response (Phase 1): Task received by the local SKYWIN backend. Autonomous planning, local LLM/vision inference, and Windows control are not implemented yet.';

  tasks.push({
    task_id: taskId,
    session_id: sessionId,
    prompt,
    status,
    is_placeholder: true,
    response_message: message,
    received_at: receivedAt,
  });

  res.status(202).json({
    task_id: taskId,
    session_id: sessionId,
    status,
    is_placeholder: true,
    message,
    received_prompt: prompt,
    agent_state: agentState,
    received_at: receivedAt,
  });
});

// GET /api/v1/tasks — mirrors services/agent/app/api/routes.py
app.get('/api/v1/tasks', (_req, res) => {
  res.json(tasks);
});

// POST /api/v1/agent/pause — mirrors services/agent/app/api/routes.py
app.post('/api/v1/agent/pause', (_req, res) => {
  agentState = 'paused';
  res.json({
    action: 'pause',
    state: agentState,
    message: 'SKYWIN agent runtime paused. No desktop actions are active in Phase 1.',
    timestamp: utcNow(),
  });
});

// POST /api/v1/agent/resume — mirrors services/agent/app/api/routes.py
app.post('/api/v1/agent/resume', (_req, res) => {
  emergencyStopActive = false;
  agentState = 'idle';
  res.json({
    action: 'resume',
    state: agentState,
    message: 'SKYWIN agent runtime resumed to idle (placeholder mode).',
    timestamp: utcNow(),
  });
});

// POST /api/v1/agent/stop — mirrors services/agent/app/api/routes.py
app.post('/api/v1/agent/stop', (_req, res) => {
  emergencyStopActive = true;
  activeTaskId = null;
  agentState = 'idle';
  res.json({
    action: 'stop',
    state: agentState,
    message: 'Stop signal recorded. No background tasks or OS actions are running in Phase 1.',
    timestamp: utcNow(),
  });
});

async function startServer(): Promise<void> {
  if (ENVIRONMENT !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: DESKTOP_ROOT,
      configFile: path.resolve(DESKTOP_ROOT, 'vite.config.ts'),
      plugins: [
        {
          name: 'skywin-dev-csp',
          transformIndexHtml: {
            order: 'post',
            handler: (html) =>
              html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'"),
          },
        },
      ],
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(DESKTOP_ROOT, 'index.html');
        const template = fs.readFileSync(templatePath, 'utf-8');
        const html = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use(express.static(DESKTOP_DIST));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(DESKTOP_DIST, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`SKYWIN server listening on http://${HOST}:${PORT} (${ENVIRONMENT})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SKYWIN server:', err);
  process.exit(1);
});
