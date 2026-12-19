import React from 'react';
import { Camera, Loader2, Pause, Play, Plug, RefreshCw, Square } from 'lucide-react';
import type { CaptureState, CaptureTarget, PerceptionConnectionState } from './types';

export interface CaptureControlsProps {
  captureState: CaptureState;
  connectionState: PerceptionConnectionState;
  selectedTarget: CaptureTarget | null;
  isLoading: boolean;
  onStart: () => void | Promise<void>;
  onCaptureFrame?: () => void | Promise<void>;
  onPause?: () => void | Promise<void>;
  onResume?: () => void | Promise<void>;
  onStop: () => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
  onConnectBridge?: () => void | Promise<void>;
}

export const CaptureControls: React.FC<CaptureControlsProps> = ({
  captureState,
  connectionState,
  selectedTarget,
  isLoading,
  onStart,
  onCaptureFrame,
  onPause,
  onResume,
  onStop,
  onRefresh,
  onConnectBridge,
}) => {
  const isConnected = connectionState === 'connected';
  const isBusy = isLoading || captureState === 'starting' || captureState === 'stopping';
  const isActive = captureState === 'active';
  const isPaused = captureState === 'paused';
  const canStart =
    isConnected &&
    Boolean(selectedTarget) &&
    !isBusy &&
    (captureState === 'idle' || captureState === 'error');
  const canCaptureFrame =
    isConnected &&
    (Boolean(selectedTarget) || isActive) &&
    !isBusy;
  const supportsPauseResume = Boolean(onPause && onResume);
  const canPauseOrResume = isConnected && !isBusy && (isActive || isPaused);
  const canStop =
    isConnected && (isActive || isPaused || captureState === 'starting');

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Capture controls"
    >
      {!isConnected && onConnectBridge && (
        <button
          type="button"
          onClick={() => void onConnectBridge()}
          disabled={isLoading || connectionState === 'connecting'}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 disabled:cursor-not-allowed text-obsidian-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
        >
          <Plug className="w-3.5 h-3.5" aria-hidden="true" />
          Connect Bridge
        </button>
      )}

      <button
        type="button"
        onClick={() => void onStart()}
        disabled={!canStart}
        title={
          !isConnected
            ? 'Bridge is disconnected'
            : !selectedTarget
              ? 'Select a monitor or window to start capture'
              : 'Start capturing the selected source'
        }
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-obsidian-800 disabled:text-slate-500 disabled:cursor-not-allowed text-obsidian-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
      >
        {captureState === 'starting' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
        )}
        Start Capture
      </button>

      {onCaptureFrame && (
        <button
          type="button"
          onClick={() => void onCaptureFrame()}
          disabled={!canCaptureFrame}
          title={
            !isConnected
              ? 'Bridge is disconnected'
              : !selectedTarget && !isActive
                ? 'Select a monitor or window to capture a frame'
                : 'Capture a single PNG frame on demand'
          }
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-skywin-accent/35 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-sky-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
        >
          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
          Capture Frame
        </button>
      )}

      {supportsPauseResume && (
        <button
          type="button"
          onClick={() => void (isPaused ? onResume?.() : onPause?.())}
          disabled={!canPauseOrResume}
          title={isPaused ? 'Resume active capture' : 'Pause active capture'}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/[0.09] bg-obsidian-800 hover:bg-obsidian-750 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
        >
          {isPaused ? (
            <>
              <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              Resume Capture
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              Pause Capture
            </>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={() => void onStop()}
        disabled={!canStop}
        title="Stop capture immediately"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-rose-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
      >
        {captureState === 'stopping' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Square className="w-3 h-3 fill-current" aria-hidden="true" />
        )}
        Stop Capture
      </button>

      <button
        type="button"
        onClick={() => void onRefresh()}
        disabled={isLoading || connectionState === 'connecting'}
        aria-label="Refresh displays and windows"
        title="Refresh displays and windows"
        className="inline-flex items-center justify-center p-2 rounded-lg border border-white/[0.08] bg-obsidian-850 hover:bg-obsidian-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-300 hover:text-slate-100 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent"
      >
        <RefreshCw
          className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
      </button>
    </div>
  );
};
