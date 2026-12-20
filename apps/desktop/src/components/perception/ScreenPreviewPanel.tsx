import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Camera,
  CameraOff,
  Loader2,
  Monitor,
  PauseCircle,
  Play,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import type {
  CaptureFrameMetadata,
  CaptureState,
  MonitorDescriptor,
  PerceptionConnectionState,
  PerceptionError,
  WindowDescriptor,
} from './types';

export interface ScreenPreviewPanelProps {
  connectionState: PerceptionConnectionState;
  captureState: CaptureState;
  isLoading: boolean;
  isMockData: boolean;
  selectedMonitor: MonitorDescriptor | null;
  selectedWindow: WindowDescriptor | null;
  previewImageUrl?: string | null;
  metadata: CaptureFrameMetadata | null;
  error: PerceptionError | null;
  onStartCapture?: () => void | Promise<void>;
  onCaptureFrame?: () => void | Promise<void>;
  onResumeCapture?: () => void | Promise<void>;
  onRetry?: () => void | Promise<void>;
}

/**
 * Intentionally schematic preview frame used ONLY during component development
 * when no real screenshot URL is provided by the Python backend.
 */
const MockSchematicFrame: React.FC<{
  targetLabel: string;
  targetSublabel: string;
  dimensionsLabel: string;
  isWindow: boolean;
  isPaused: boolean;
}> = ({ targetLabel, targetSublabel, dimensionsLabel, isWindow, isPaused }) => (
  <div className="relative w-full h-full flex items-center justify-center bg-obsidian-950 overflow-hidden select-none">
    {/* Subtle technical drafting grid */}
    <svg
      className="absolute inset-0 w-full h-full text-white/[0.04]"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="skywin-preview-grid"
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 32 0 L 0 0 0 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#skywin-preview-grid)" />
    </svg>

    {/* Viewport corner reticles */}
    <div className="absolute inset-4 pointer-events-none" aria-hidden="true">
      <div className="absolute top-0 left-0 w-4 h-4 border-t border-l border-skywin-accent/40" />
      <div className="absolute top-0 right-0 w-4 h-4 border-t border-r border-skywin-accent/40" />
      <div className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-skywin-accent/40" />
      <div className="absolute bottom-0 right-0 w-4 h-4 border-b border-r border-skywin-accent/40" />
    </div>

    {/* Schematic desktop / window silhouette */}
    <div
      className={`relative z-10 w-[72%] max-w-[540px] aspect-[16/10] rounded-lg border border-white/[0.1] bg-obsidian-900/90 flex flex-col overflow-hidden transition-opacity duration-200 ${
        isPaused ? 'opacity-45' : 'opacity-100'
      }`}
    >
      <div className="h-7 px-3 flex items-center justify-between border-b border-white/[0.07] bg-obsidian-850/90 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          {isWindow ? (
            <AppWindow className="w-3 h-3 text-skywin-accent shrink-0" aria-hidden="true" />
          ) : (
            <Monitor className="w-3 h-3 text-skywin-accent shrink-0" aria-hidden="true" />
          )}
          <span className="truncate text-slate-300">{targetLabel}</span>
        </span>
        <span className="font-mono tabular-nums text-[10px] text-slate-500 shrink-0">
          {dimensionsLabel}
        </span>
      </div>

      <div className="flex-1 p-4 flex flex-col items-center justify-center text-center gap-2">
        <div className="text-xs font-medium text-slate-200">
          Mock Preview Frame — No Live Capture
        </div>
        <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
          Component-development schematic for{' '}
          <span className="text-slate-300">{targetSublabel}</span>. Real PNG/WebP
          frames will render here once the local Python backend connects to the
          Windows capture bridge.
        </p>
      </div>
    </div>
  </div>
);

export const ScreenPreviewPanel: React.FC<ScreenPreviewPanelProps> = ({
  connectionState,
  captureState,
  isLoading,
  isMockData,
  selectedMonitor,
  selectedWindow,
  previewImageUrl,
  metadata,
  error,
  onStartCapture,
  onCaptureFrame,
  onResumeCapture,
  onRetry,
}) => {
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  useEffect(() => {
    setImageLoadFailed(false);
  }, [previewImageUrl]);

  const hasTarget = Boolean(selectedMonitor || selectedWindow);
  const targetLabel = selectedWindow
    ? selectedWindow.title || '(Untitled window)'
    : selectedMonitor
      ? `Display ${selectedMonitor.index} · ${selectedMonitor.name}`
      : 'No source selected';

  const targetSublabel = selectedWindow
    ? `${selectedWindow.processName} (PID ${selectedWindow.processId})`
    : selectedMonitor
      ? `${selectedMonitor.width}×${selectedMonitor.height} monitor`
      : '';

  const resolutionLabel = metadata
    ? `${metadata.width}×${metadata.height}`
    : selectedWindow?.bounds
      ? `${selectedWindow.bounds.width}×${selectedWindow.bounds.height}`
      : selectedMonitor
        ? `${selectedMonitor.width}×${selectedMonitor.height}`
        : '—';

  const renderContent = () => {
    if (connectionState === 'disconnected') {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center text-center px-6 py-10 gap-3 bg-obsidian-950">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center">
            <WifiOff className="w-5 h-5 text-rose-400" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-sm">
            <div className="text-sm font-medium text-slate-100">
              Capture Bridge Disconnected
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Unable to reach the local perception backend. Start the local service
              to enumerate monitors, open windows, and receive frames.
            </p>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={() => void onRetry()}
              className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/[0.1] bg-obsidian-850 hover:bg-obsidian-800 text-xs font-medium text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry Connection
            </button>
          )}
        </div>
      );
    }

    if (isLoading || connectionState === 'connecting' || captureState === 'starting') {
      return (
        <div
          className="h-full w-full flex flex-col items-center justify-center text-center px-6 py-10 gap-3 bg-obsidian-950"
          aria-busy="true"
        >
          <Loader2
            className="w-6 h-6 text-skywin-accent animate-spin"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <div className="text-sm font-medium text-slate-200">
              {captureState === 'starting'
                ? 'Starting capture session...'
                : 'Loading perception sources...'}
            </div>
            <p className="text-xs text-slate-500">
              Waiting for response from the local backend.
            </p>
          </div>
        </div>
      );
    }

    if (captureState === 'error' || error) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center text-center px-6 py-10 gap-3 bg-obsidian-950">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-rose-400" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-md">
            <div className="text-sm font-medium text-rose-200">
              {error?.message ?? 'An unexpected capture error occurred.'}
            </div>
            {error?.code && (
              <div className="text-[11px] font-mono text-rose-300/80">
                Code: {error.code}
              </div>
            )}
            {error?.details && (
              <p className="text-xs text-slate-400 pt-1 leading-relaxed">
                {error.details}
              </p>
            )}
          </div>
          {(onRetry || onStartCapture) && (
            <button
              type="button"
              onClick={() => void (onRetry ? onRetry() : onStartCapture?.())}
              className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-400/30 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-medium text-rose-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      );
    }

    const showRealImage = Boolean(previewImageUrl) && !imageLoadFailed;
    const isPaused = captureState === 'paused';

    if (!hasTarget && !showRealImage) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center text-center px-6 py-10 gap-3 bg-obsidian-950">
          <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center">
            <Monitor className="w-5 h-5 text-slate-400" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-sm">
            <div className="text-sm font-medium text-slate-200">
              No Capture Source Selected
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Choose a display or open window from the source list to inspect its
              details and prepare a local capture session.
            </p>
          </div>
        </div>
      );
    }

    if ((captureState === 'idle' || captureState === 'stopping') && !showRealImage) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center text-center px-6 py-10 gap-3 bg-obsidian-950">
          <div className="w-10 h-10 rounded-xl bg-obsidian-850 border border-white/[0.08] flex items-center justify-center">
            <CameraOff className="w-5 h-5 text-slate-400" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-sm">
            <div className="text-sm font-medium text-slate-200">
              {captureState === 'stopping'
                ? 'Stopping capture session...'
                : 'Capture Session Stopped · No Frame Captured'}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Target ready:{' '}
              <span className="text-slate-200 font-medium">{targetLabel}</span>
              {' · '}
              <span className="font-mono tabular-nums text-slate-300">
                {resolutionLabel}
              </span>
            </p>
          </div>
          {captureState === 'idle' && (onCaptureFrame || onStartCapture) && (
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              {onStartCapture && (
                <button
                  type="button"
                  onClick={() => void onStartCapture()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-obsidian-950 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  Start Capture
                </button>
              )}
              {onCaptureFrame && (
                <button
                  type="button"
                  onClick={() => void onCaptureFrame()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-skywin-accent/35 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  Capture Frame
                </button>
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="relative w-full h-full bg-obsidian-950">
        {showRealImage ? (
          <img
            src={previewImageUrl ?? ''}
            alt={`Captured preview of ${targetLabel}`}
            referrerPolicy="no-referrer"
            onError={() => setImageLoadFailed(true)}
            className={`w-full h-full object-contain transition-opacity duration-200 ${
              isPaused ? 'opacity-45' : 'opacity-100'
            }`}
          />
        ) : isMockData ? (
          <MockSchematicFrame
            targetLabel={targetLabel}
            targetSublabel={targetSublabel || targetLabel}
            dimensionsLabel={resolutionLabel}
            isWindow={Boolean(selectedWindow)}
            isPaused={isPaused}
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center text-center px-6 py-10 gap-3 bg-obsidian-950">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center">
              <Camera className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-sm">
              <div className="text-sm font-medium text-slate-200">
                Capture Session Active · No Frame Captured
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Session ready for{' '}
                <span className="text-slate-200 font-medium">{targetLabel}</span>.
                Click Capture Frame to acquire an on-demand local PNG snapshot.
              </p>
            </div>
            {onCaptureFrame && (
              <button
                type="button"
                onClick={() => void onCaptureFrame()}
                className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-obsidian-950 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                Capture Frame
              </button>
            )}
          </div>
        )}

        {/* Measured bottom contrast scrim for readable target caption */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-end justify-between px-4 pb-2.5 gap-4">
          <div className="min-w-0 flex items-center gap-2 text-[11px] text-slate-200">
            <span className="truncate font-medium">{targetLabel}</span>
            {!isMockData && showRealImage && (
              <>
                <span className="text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`shrink-0 font-medium ${
                    captureState === 'active' ? 'text-emerald-300' : 'text-slate-300'
                  }`}
                >
                  {captureState === 'active'
                    ? 'Capture session active'
                    : 'Last captured frame · Session stopped'}
                </span>
              </>
            )}
            {isMockData && (
              <>
                <span className="text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span className="text-amber-300 shrink-0">Mock data</span>
              </>
            )}
            {imageLoadFailed && (
              <>
                <span className="text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span className="text-rose-300 shrink-0">
                  Frame image unavailable
                </span>
              </>
            )}
          </div>
          <div className="font-mono tabular-nums text-[11px] text-slate-300 shrink-0">
            {resolutionLabel}
            {metadata?.fps !== undefined ? ` · ${metadata.fps} fps` : ''}
          </div>
        </div>

        {/* Paused overlay */}
        {isPaused && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-obsidian-950/55 backdrop-blur-[2px] gap-2.5">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-amber-200">
              <PauseCircle className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>Capture Paused</span>
            </div>
            {onResumeCapture && (
              <button
                type="button"
                onClick={() => void onResumeCapture()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-white/[0.12] text-xs font-medium text-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
              >
                <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                Resume Capture
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-obsidian-950 overflow-hidden aspect-video w-full">
      {renderContent()}
    </div>
  );
};
