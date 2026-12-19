import { BrowserWindow, app, ipcMain, session } from 'electron';
import path from 'node:path';
import { LocalBackendClient } from './backendClient';

const backendClient = new LocalBackendClient();
let mainWindow: BrowserWindow | null = null;

function isAllowedDevUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
  } catch {
    return false;
  }
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    frame: false,
    backgroundColor: '#070A10',
    title: 'SKYWIN',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: !app.isPackaged,
    },
  });

  // Block unexpected popups and navigation away from the app shell.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    const devUrl = process.env.SKYWIN_DEV_URL;
    if (devUrl && targetUrl.startsWith(devUrl)) {
      return;
    }
    if (targetUrl.startsWith('file://')) {
      return;
    }
    event.preventDefault();
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  win.on('maximize', () => {
    win.webContents.send('window:state-changed', { isMaximized: true });
  });

  win.on('unmaximize', () => {
    win.webContents.send('window:state-changed', { isMaximized: false });
  });

  const devUrl = process.env.SKYWIN_DEV_URL;
  if (devUrl && isAllowedDevUrl(devUrl)) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  return win;
}

function registerIpcHandlers(): void {
  // Backend communication (strictly allowlisted endpoints on 127.0.0.1).
  ipcMain.handle('backend:health', () => backendClient.getHealth());
  ipcMain.handle('backend:status', () => backendClient.getAgentStatus());
  ipcMain.handle('backend:list-tasks', () => backendClient.listTasks());
  ipcMain.handle('backend:submit-task', (_event, payload: { prompt?: unknown; sessionId?: unknown }) => {
    const prompt = typeof payload?.prompt === 'string' ? payload.prompt : '';
    const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : undefined;
    return backendClient.submitTask(prompt, sessionId);
  });
  ipcMain.handle('backend:pause', () => backendClient.pauseAgent());
  ipcMain.handle('backend:resume', () => backendClient.resumeAgent());
  ipcMain.handle('backend:stop', () => backendClient.stopAgent());

  // Phase 2 read-only perception endpoints (strictly mediated via localhost FastAPI backend).
  ipcMain.handle('perception:bridge-status', () => backendClient.getBridgeStatus());
  ipcMain.handle('perception:bridge-connect', () => backendClient.connectBridge());
  ipcMain.handle('perception:bridge-disconnect', () => backendClient.disconnectBridge());
  ipcMain.handle('perception:list-windows', () => backendClient.listWindows());
  ipcMain.handle('perception:list-monitors', () => backendClient.listMonitors());
  ipcMain.handle(
    'perception:capture-start',
    (
      _event,
      payload: { targetType?: unknown; targetHandle?: unknown; userActivated?: unknown }
    ) => {
      const targetType = payload?.targetType === 'monitor' ? 'monitor' : 'window';
      const targetHandle =
        typeof payload?.targetHandle === 'number' || typeof payload?.targetHandle === 'string'
          ? payload.targetHandle
          : 0;
      const userActivated = payload?.userActivated === true;
      return backendClient.startCaptureSession(targetType, targetHandle, userActivated);
    }
  );
  ipcMain.handle('perception:capture-stop', () => backendClient.stopCaptureSession());
  ipcMain.handle(
    'perception:capture-frame',
    (
      _event,
      payload: { targetType?: unknown; targetHandle?: unknown; userActivated?: unknown }
    ) => {
      const targetType =
        payload?.targetType === 'window' || payload?.targetType === 'monitor'
          ? payload.targetType
          : undefined;
      const targetHandle =
        typeof payload?.targetHandle === 'number' || typeof payload?.targetHandle === 'string'
          ? payload.targetHandle
          : undefined;
      const userActivated = payload?.userActivated === true;
      return backendClient.captureFrame(targetType, targetHandle, userActivated);
    }
  );

  // App metadata (read-only, no secrets).
  ipcMain.handle('app:info', () => ({
    name: 'SKYWIN',
    version: app.getVersion(),
    platform: process.platform,
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome,
    nodeVersion: process.versions.node,
    backendUrl: backendClient.baseUrl,
    security: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      localOnly: true,
    },
  }));

  // Window controls for custom native-style Windows titlebar.
  ipcMain.handle('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  });
  ipcMain.handle('window:toggle-maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return false;
    if (win.isMaximized()) {
      win.unmaximize();
      return false;
    }
    win.maximize();
    return true;
  });
  ipcMain.handle('window:close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close();
  });
  ipcMain.handle('window:is-maximized', (event) => {
    return BrowserWindow.fromWebContents(event.sender)?.isMaximized() ?? false;
  });
}

app.whenReady().then(() => {
  // Deny browser permission requests by default until explicit user-controlled features are added.
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });

  registerIpcHandlers();
  mainWindow = createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  mainWindow = null;
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Prevent unused reference warning while keeping singleton window handle.
void mainWindow;
