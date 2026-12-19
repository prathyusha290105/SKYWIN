import React, { useState } from 'react';
import {
  Camera,
  CameraOff,
  Pause,
  Play,
  RefreshCw,
  Square,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { skywinApi } from '../services/api';
import { useSkywinStore } from '../store/useSkywinStore';

interface StatusBarProps {
  onRefresh: () => Promise<void>;
}

export const StatusBar: React.FC<StatusBarProps> = ({ onRefresh }) => {
  const { connectionState, agentStatus, addMessage } = useSkywinStore();
  const [pendingAction, setPendingAction] = useState<'pause' | 'resume' | 'stop' | null>(null);

  const isConnected = connectionState === 'connected';
  const isPaused = agentStatus?.state === 'paused';

  const handlePauseOrResume = async () => {
    if (!isConnected || pendingAction) return;
    const action = isPaused ? 'resume' : 'pause';
    setPendingAction(action);
    try {
      const result = isPaused ? await skywinApi.resumeAgent() : await skywinApi.pauseAgent();
      if (result.ok && result.data) {
        addMessage({
          role: 'system',
          content: result.data.message,
          timestamp: result.data.timestamp,
        });
      } else {
        addMessage({
          role: 'error',
          content: result.error ?? `Failed to ${action} agent runtime.`,
          timestamp: new Date().toISOString(),
        });
      }
      await onRefresh();
    } finally {
      setPendingAction(null);
    }
  };

  const handleStop = async () => {
    if (!isConnected || pendingAction) return;
    setPendingAction('stop');
    try {
      const result = await skywinApi.stopAgent();
      if (result.ok && result.data) {
        addMessage({
          role: 'system',
          content: result.data.message,
          timestamp: result.data.timestamp,
        });
      } else {
        addMessage({
          role: 'error',
          content: result.error ?? 'Failed to stop agent runtime.',
          timestamp: new Date().toISOString(),
        });
      }
      await onRefresh();
    } finally {
      setPendingAction(null);
    }
  };

  const executionLabel = !isConnected
    ? 'Offline'
    : agentStatus?.state
      ? agentStatus.state.charAt(0).toUpperCase() + agentStatus.state.slice(1)
      : 'Syncing';

  const executionStyle = !isConnected
    ? 'bg-rose-500/10 text-rose-300 border-rose-500/25'
    : agentStatus?.state === 'paused'
      ? 'bg-amber-500/10 text-amber-300 border-amber-500/25'
      : agentStatus?.state === 'running'
        ? 'bg-sky-500/10 text-sky-300 border-sky-500/25'
        : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25';

  return (
    <div className="shrink-0 h-14 px-5 flex items-center justify-between gap-4 border-b border-white/[0.06] bg-obsidian-900/60 backdrop-blur-sm">
      <div className="flex items-center gap-3 min-w-0">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${executionStyle}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          Agent: {executionLabel}
        </span>

        {agentStatus?.screen_capture_active ? (
          <span
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-rose-500/40 bg-rose-500/15 text-xs font-medium text-rose-200"
            title="Screen capture session is actively enabled by user"
          >
            <Camera className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
            Capture Active
          </span>
        ) : (
          <span
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-white/[0.07] bg-white/[0.03] text-xs text-slate-400"
            title="No screen capture session is running"
          >
            <CameraOff className="w-3.5 h-3.5 text-slate-500" />
            Capture Inactive
          </span>
        )}

        <span
          className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs ${
            isConnected
              ? 'border-white/[0.07] bg-white/[0.03] text-slate-300'
              : 'border-rose-500/25 bg-rose-500/10 text-rose-300'
          }`}
        >
          {isConnected ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono text-[11px]">127.0.0.1:8765</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-rose-400" />
              <span>Disconnected</span>
            </>
          )}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void onRefresh()}
          className="p-2 rounded-lg border border-white/[0.07] bg-white/[0.03] text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition-colors"
          title="Refresh backend status"
          aria-label="Refresh backend status"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          disabled={!isConnected || pendingAction !== null}
          onClick={() => void handlePauseOrResume()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.08] bg-obsidian-800 hover:bg-obsidian-750 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-200 transition-colors"
        >
          {isPaused ? (
            <>
              <Play className="w-3.5 h-3.5 text-emerald-400" />
              Resume
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5 text-amber-400" />
              Pause
            </>
          )}
        </button>

        <button
          type="button"
          disabled={!isConnected || pendingAction !== null}
          onClick={() => void handleStop()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-rose-200 transition-colors"
        >
          <Square className="w-3 h-3 fill-current" />
          Stop
        </button>
      </div>
    </div>
  );
};
