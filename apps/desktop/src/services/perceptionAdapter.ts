import type {
  CaptureFrameMetadata as UiCaptureFrameMetadata,
  CapturePixelFormat,
  MonitorDescriptor as UiMonitorDescriptor,
  PerceptionError,
  WindowDescriptor as UiWindowDescriptor,
} from '../components/perception/types';
import type {
  CaptureFrameResponse,
  MonitorInfo,
  WindowInfo,
} from '../types/skywin';

export interface AdaptedMonitor {
  ui: UiMonitorDescriptor;
  numericHandle: number;
}

export interface AdaptedWindow {
  ui: UiWindowDescriptor;
  numericHandle: number;
}

const PIXEL_FORMAT_MAP: Record<string, CapturePixelFormat> = {
  B8G8R8A8_UNORM: 'BGRA8',
  BGRA8: 'BGRA8',
  R8G8B8A8_UNORM: 'RGBA8',
  RGBA8: 'RGBA8',
  NV12: 'NV12',
  RGB24: 'RGB24',
};

export function mapPixelFormat(raw: string | undefined): CapturePixelFormat {
  if (!raw) return 'BGRA8';
  return PIXEL_FORMAT_MAP[raw.trim().toUpperCase()] ?? 'BGRA8';
}

export function adaptMonitor(monitor: MonitorInfo, index: number): AdaptedMonitor {
  const width = monitor.bounds?.width ?? 0;
  const height = monitor.bounds?.height ?? 0;

  return {
    numericHandle: monitor.handle,
    ui: {
      id: monitor.handle_hex,
      index: index + 1,
      name: monitor.device_name || monitor.handle_hex,
      isPrimary: monitor.is_primary,
      width,
      height,
      bounds: {
        x: monitor.bounds?.left ?? 0,
        y: monitor.bounds?.top ?? 0,
        width,
        height,
      },
      // Do not invent refresh rate or DPI scale when not reported by the backend.
      refreshRateHz: undefined,
      scalePercent: undefined,
    },
  };
}

export function adaptWindow(win: WindowInfo): AdaptedWindow {
  return {
    numericHandle: win.handle,
    ui: {
      handle: win.handle_hex,
      title: win.title,
      processName: win.process_name,
      processId: win.process_id,
      isVisible: win.is_visible,
      isMinimized: win.is_minimized,
      isActive: win.is_active,
      bounds: win.bounds
        ? {
            x: win.bounds.left,
            y: win.bounds.top,
            width: win.bounds.width,
            height: win.bounds.height,
          }
        : undefined,
    },
  };
}

export function adaptCapturedFrame(
  response: CaptureFrameResponse
): { previewImageUrl: string | null; metadata: UiCaptureFrameMetadata } {
  const meta = response.metadata;
  const mime = meta?.mime_type?.trim() || 'image/png';
  const base64 = response.image_base64?.trim() ?? '';
  const previewImageUrl = base64.length > 0 ? `data:${mime};base64,${base64}` : null;

  return {
    previewImageUrl,
    metadata: {
      width: meta?.width ?? 0,
      height: meta?.height ?? 0,
      pixelFormat: mapPixelFormat(meta?.pixel_format),
      capturedAt: meta?.captured_at ?? new Date().toISOString(),
      byteSize: meta?.byte_length,
      captureMethod: meta?.capture_method,
    },
  };
}

export function parseBackendError(
  rawMessage: string | undefined,
  fallbackMessage: string
): PerceptionError {
  const text = rawMessage?.trim() || fallbackMessage;
  const bracketMatch = /^\[([A-Z0-9_]+)\]\s*(.+)$/.exec(text);
  if (bracketMatch) {
    return {
      code: bracketMatch[1],
      message: bracketMatch[2],
      timestamp: new Date().toISOString(),
    };
  }
  return {
    code: 'PERCEPTION_ERROR',
    message: text,
    timestamp: new Date().toISOString(),
  };
}
