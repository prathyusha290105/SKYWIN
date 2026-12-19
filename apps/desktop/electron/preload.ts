import { contextBridge, ipcRenderer } from 'electron';

/**
 * Minimal, typed preload bridge exposed to the renderer process.
 * No raw ipcRenderer, Node.js APIs, filesystem, or shell execution are exposed.
 */
const skywinBridge = {
  getHealth: () => ipcRenderer.invoke('backend:health'),
  getAgentStatus: () => ipcRenderer.invoke('backend:status'),
  listTasks: () => ipcRenderer.invoke('backend:list-tasks'),
  submitTask: (prompt: string, sessionId?: string) =>
    ipcRenderer.invoke('backend:submit-task', { prompt, sessionId }),
  pauseAgent: () => ipcRenderer.invoke('backend:pause'),
  resumeAgent: () => ipcRenderer.invoke('backend:resume'),
  stopAgent: () => ipcRenderer.invoke('backend:stop'),
  getBridgeStatus: () => ipcRenderer.invoke('perception:bridge-status'),
  connectBridge: () => ipcRenderer.invoke('perception:bridge-connect'),
  disconnectBridge: () => ipcRenderer.invoke('perception:bridge-disconnect'),
  listWindows: () => ipcRenderer.invoke('perception:list-windows'),
  listMonitors: () => ipcRenderer.invoke('perception:list-monitors'),
  startCaptureSession: (
    targetType: 'window' | 'monitor',
    targetHandle: number | string,
    userActivated: boolean
  ) =>
    ipcRenderer.invoke('perception:capture-start', {
      targetType,
      targetHandle,
      userActivated,
    }),
  stopCaptureSession: () => ipcRenderer.invoke('perception:capture-stop'),
  captureFrame: (
    targetType?: 'window' | 'monitor',
    targetHandle?: number | string,
    userActivated: boolean = false
  ) =>
    ipcRenderer.invoke('perception:capture-frame', {
      targetType,
      targetHandle,
      userActivated,
    }),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowToggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
  windowClose: () => ipcRenderer.invoke('window:close'),
  isWindowMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  onWindowStateChange: (callback: (state: { isMaximized: boolean }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: { isMaximized: boolean }) => {
      callback(state);
    };
    ipcRenderer.on('window:state-changed', listener);
    return () => {
      ipcRenderer.removeListener('window:state-changed', listener);
    };
  },
};

contextBridge.exposeInMainWorld('skywin', skywinBridge);
