import type {
  CaptureFrameMetadata,
  MonitorDescriptor,
  PerceptionError,
  WindowDescriptor,
} from './types';

/**
 * MOCK DATA — FOR COMPONENT DEVELOPMENT ONLY.
 *
 * Replace these fixtures with real responses from the local Python backend
 * (which will receive real frames and window lists from the C# Windows bridge).
 * No screen capture or OS enumeration happens here.
 */

export const MOCK_MONITORS: MonitorDescriptor[] = [
  {
    id: 'mock_display_1',
    index: 1,
    name: 'DELL U2723QE (Primary)',
    isPrimary: true,
    width: 2560,
    height: 1440,
    bounds: { x: 0, y: 0, width: 2560, height: 1440 },
    refreshRateHz: 60,
    scalePercent: 125,
  },
  {
    id: 'mock_display_2',
    index: 2,
    name: 'LG 27GP850 (Secondary)',
    isPrimary: false,
    width: 1920,
    height: 1080,
    bounds: { x: 2560, y: 180, width: 1920, height: 1080 },
    refreshRateHz: 144,
    scalePercent: 100,
  },
];

export const MOCK_WINDOWS: WindowDescriptor[] = [
  {
    handle: '0x001A08F2',
    title: 'SKYWIN — Visual Studio Code',
    processName: 'Code.exe',
    processId: 14820,
    isVisible: true,
    isMinimized: false,
    bounds: { x: 120, y: 64, width: 1680, height: 1020 },
    monitorId: 'mock_display_1',
  },
  {
    handle: '0x00240C10',
    title: 'Windows Terminal — PowerShell',
    processName: 'WindowsTerminal.exe',
    processId: 9316,
    isVisible: true,
    isMinimized: false,
    bounds: { x: 1640, y: 420, width: 860, height: 560 },
    monitorId: 'mock_display_1',
  },
  {
    handle: '0x000E19D4',
    title: 'Architecture Notes — Microsoft Edge',
    processName: 'msedge.exe',
    processId: 21408,
    isVisible: true,
    isMinimized: false,
    bounds: { x: 2620, y: 220, width: 1440, height: 900 },
    monitorId: 'mock_display_2',
  },
  {
    handle: '0x003105AA',
    title: 'SKYWIN Workspace — File Explorer',
    processName: 'explorer.exe',
    processId: 6120,
    isVisible: true,
    isMinimized: true,
    bounds: { x: 320, y: 180, width: 1120, height: 720 },
    monitorId: 'mock_display_1',
  },
  {
    handle: '0x004702B8',
    title: 'Task Manager',
    processName: 'Taskmgr.exe',
    processId: 18244,
    isVisible: true,
    isMinimized: true,
    bounds: { x: 2740, y: 310, width: 920, height: 680 },
    monitorId: 'mock_display_2',
  },
];

export function createMockMetadata(
  width: number,
  height: number,
  frameIndex = 142
): CaptureFrameMetadata {
  return {
    width,
    height,
    pixelFormat: 'BGRA8',
    capturedAt: new Date().toISOString(),
    fps: 12,
    frameIndex,
    byteSize: width * height * 4,
    captureLatencyMs: 8,
    captureMethod: 'Mock Fixture (WGC planned)',
  };
}

export const MOCK_ERROR: PerceptionError = {
  code: 'WGC_SESSION_FAILED',
  message: 'Unable to initialize screen capture session for the selected target.',
  details: 'The mock error state demonstrates how backend capture errors should be surfaced.',
  timestamp: new Date().toISOString(),
};
