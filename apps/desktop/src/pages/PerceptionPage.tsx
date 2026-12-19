import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Camera,
  CameraOff,
  Monitor,
  Plug,
  RefreshCw,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { skywinApi } from '../services/api';
import { useSkywinStore } from '../store/useSkywinStore';
import type {
  BridgeStatusResponse,
  CaptureFrameResponse,
  MonitorInfo,
  WindowInfo,
} from '../types/skywin';

interface PerceptionPageProps {
  onRefreshGlobal: () => Promise<void>;
}

export const PerceptionPage: React.FC<PerceptionPageProps> = ({ onRefreshGlobal }) => {
  const { connectionState } = useSkywinStore();
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatusResponse | null>(null);
  const [windows, setWindows] = useState<WindowInfo[]>([]);
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [selectedTarget, setSelectedTarget] = useState<{
    type: 'window' | 'monitor';
    handle: number;
    label: string;
  } | null>(null);
  const [latestFrame, setLatestFrame] = useState<CaptureFrameResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const backendOnline = connectionState === 'connected';

  const refreshPerception = useCallback(async () => {
    if (!backendOnline) return;
    setError(null);
    const statusRes = await skywinApi.getBridgeStatus();
    if (statusRes.ok && statusRes.data) {
      setBridgeStatus(statusRes.data);
      if (statusRes.data.connected) {
        const [winRes, monRes] = await Promise.all([
          skywinApi.listWindows(),
          skywinApi.listMonitors(),
        ]);
        if (winRes.ok && winRes.data) setWindows(winRes.data.windows);
        if (monRes.ok && monRes.data) setMonitors(monRes.data.monitors);
      } else {
        setWindows([]);
        setMonitors([]);
      }
    } else {
      setError(statusRes.error ?? 'Failed to fetch Windows bridge status.');
    }
    await onRefreshGlobal();
  }, [backendOnline, onRefreshGlobal]);

  useEffect(() => {
    void refreshPerception();
  }, [refreshPerception]);

  const handleConnect = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await skywinApi.connectBridge();
      if (!res.ok) {
        setError(res.error ?? 'Unable to connect to Windows bridge.');
      }
      await refreshPerception();
    } finally {
      setBusy(false);
    }
  };

  const handleStartCapture = async () => {
    if (!selectedTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res = await skywinApi.startCaptureSession(
        selectedTarget.type,
        selectedTarget.handle,
        true
      );
      if (!res.ok) {
        setError(res.error ?? 'Failed to start capture session.');
      }
      await refreshPerception();
    } finally {
      setBusy(false);
    }
  };

  const handleStopCapture = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await skywinApi.stopCaptureSession();
      if (!res.ok) {
        setError(res.error ?? 'Failed to stop capture session.');
      }
      await refreshPerception();
    } finally {
      setBusy(false);
    }
  };

  const handleCaptureFrame = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await skywinApi.captureFrame(
        selectedTarget?.type,
        selectedTarget?.handle,
        true
      );
      if (res.ok && res.data) {
        setLatestFrame(res.data);
      } else {
        setError(res.error ?? 'Failed to capture frame.');
      }
      await refreshPerception();
    } finally {
      setBusy(false);
    }
  };

  const bridgeConnected = Boolean(bridgeStatus?.connected);
  const captureActive = Boolean(bridgeStatus?.screen_capture_active);

  return (
    <div className="flex-1 overflow-y-auto px-7 py-6 desktop-grid-bg">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              Desktop Perception
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Read-only window enumeration and explicit, on-demand Windows Graphics Capture.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              Read-Only
            </span>
            <button
              type="button"
              onClick={() => void refreshPerception()}
              disabled={!backendOnline || busy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-750 border border-white/[0.08] disabled:opacity-40 text-xs font-medium text-slate-200 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Visible Capture Active Banner */}
        {captureActive && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-rose-100">
              <Camera className="w-4 h-4 text-rose-400 animate-pulse" />
              <span>
                <strong>Screen Capture Active</strong> — Target:{' '}
                <span className="font-mono">{bridgeStatus?.active_capture_target_title}</span> (
                {bridgeStatus?.active_capture_target_type})
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleStopCapture()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-medium text-rose-100"
            >
              <Square className="w-3 h-3 fill-current" />
              Stop Capture
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
        )}

        {/* Bridge Status Card */}
        <section className="rounded-2xl bg-obsidian-850 border border-white/[0.07] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                bridgeConnected
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-white/[0.04] border-white/[0.08] text-slate-500'
              }`}
            >
              <Plug className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-100">
                Windows Bridge {bridgeConnected ? 'Connected' : 'Offline'}
              </div>
              <div className="text-xs text-slate-400 font-mono truncate">
                {bridgeStatus?.pipe_path ?? '\\\\.\\pipe\\skywin-bridge-v1'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!bridgeConnected && (
              <button
                type="button"
                onClick={() => void handleConnect()}
                disabled={!backendOnline || busy}
                className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-xs font-semibold text-obsidian-950"
              >
                Connect Bridge
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleStartCapture()}
              disabled={!bridgeConnected || !selectedTarget || busy || captureActive}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-750 border border-white/[0.08] disabled:opacity-40 text-xs font-medium text-slate-200"
            >
              <Camera className="w-3.5 h-3.5 text-skywin-accent" />
              Start Session
            </button>
            <button
              type="button"
              onClick={() => void handleCaptureFrame()}
              disabled={!bridgeConnected || (!selectedTarget && !captureActive) || busy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-skywin-accent/35 disabled:opacity-40 text-xs font-medium text-sky-200"
            >
              <Camera className="w-3.5 h-3.5" />
              Capture Frame
            </button>
          </div>
        </section>

        <div className="grid lg:grid-cols-2 gap-4">
          {/* Windows & Monitors */}
          <div className="space-y-4">
            <section className="rounded-2xl bg-obsidian-850 border border-white/[0.07] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Monitor className="w-3.5 h-3.5" />
                  Monitors ({monitors.length})
                </h2>
              </div>
              {monitors.length === 0 ? (
                <p className="text-xs text-slate-500">Connect to the bridge to inspect monitors.</p>
              ) : (
                <div className="space-y-1.5">
                  {monitors.map((m) => {
                    const selected =
                      selectedTarget?.type === 'monitor' && selectedTarget.handle === m.handle;
                    return (
                      <button
                        key={m.handle}
                        type="button"
                        onClick={() =>
                          setSelectedTarget({
                            type: 'monitor',
                            handle: m.handle,
                            label: m.device_name,
                          })
                        }
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-all ${
                          selected
                            ? 'bg-skywin-accent/12 border-skywin-accent/40 text-sky-100'
                            : 'bg-obsidian-900/60 border-white/[0.05] text-slate-300 hover:bg-obsidian-800'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-medium">{m.device_name}</span>
                          {m.is_primary && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px]">
                              Primary
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                          {m.bounds.width}×{m.bounds.height} · {m.handle_hex}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-obsidian-850 border border-white/[0.07] p-4 space-y-3">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <AppWindow className="w-3.5 h-3.5" />
                Open Windows ({windows.length})
              </h2>
              {windows.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bridgeConnected
                    ? 'No visible titled application windows found.'
                    : 'Connect to the Windows bridge to enumerate open windows.'}
                </p>
              ) : (
                <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
                  {windows.map((w) => {
                    const selected =
                      selectedTarget?.type === 'window' && selectedTarget.handle === w.handle;
                    return (
                      <button
                        key={w.handle}
                        type="button"
                        onClick={() =>
                          setSelectedTarget({ type: 'window', handle: w.handle, label: w.title })
                        }
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-all ${
                          selected
                            ? 'bg-skywin-accent/12 border-skywin-accent/40 text-sky-100'
                            : 'bg-obsidian-900/60 border-white/[0.05] text-slate-300 hover:bg-obsidian-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">{w.title}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            {w.is_active && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px]">
                                Active
                              </span>
                            )}
                            {w.is_minimized && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px]">
                                Minimized
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 font-mono truncate">
                          {w.process_name} (PID {w.process_id}) · {w.bounds.width}×{w.bounds.height} ·{' '}
                          {w.handle_hex}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Captured Frame Preview */}
          <section className="rounded-2xl bg-obsidian-850 border border-white/[0.07] p-4 flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              On-Demand Frame Preview
            </h2>
            {!latestFrame ? (
              <div className="flex-1 min-h-[260px] rounded-xl bg-obsidian-900/70 border border-dashed border-white/[0.08] flex flex-col items-center justify-center text-center p-6">
                <CameraOff className="w-7 h-7 text-slate-600 mb-2.5" />
                <div className="text-sm font-medium text-slate-300">No frame captured yet</div>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Select a visible window or monitor and click <strong>Capture Frame</strong> to
                  acquire a single local PNG via Windows Graphics Capture.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl overflow-hidden border border-white/[0.08] bg-obsidian-950">
                  <img
                    src={`data:${latestFrame.metadata.mime_type};base64,${latestFrame.image_base64}`}
                    alt={`Captured ${latestFrame.metadata.target_title}`}
                    className="w-full h-auto max-h-[380px] object-contain"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-400">
                  <div className="rounded-lg bg-obsidian-900/70 border border-white/[0.05] px-3 py-2">
                    <div className="text-slate-500 font-sans">Target</div>
                    <div className="text-slate-200 truncate">
                      {latestFrame.metadata.target_title}
                    </div>
                  </div>
                  <div className="rounded-lg bg-obsidian-900/70 border border-white/[0.05] px-3 py-2">
                    <div className="text-slate-500 font-sans">Dimensions</div>
                    <div className="text-slate-200">
                      {latestFrame.metadata.width}×{latestFrame.metadata.height}
                    </div>
                  </div>
                  <div className="rounded-lg bg-obsidian-900/70 border border-white/[0.05] px-3 py-2">
                    <div className="text-slate-500 font-sans">Payload</div>
                    <div className="text-slate-200">
                      {(latestFrame.metadata.byte_length / 1024).toFixed(1)} KB (PNG)
                    </div>
                  </div>
                  <div className="rounded-lg bg-obsidian-900/70 border border-white/[0.05] px-3 py-2">
                    <div className="text-slate-500 font-sans">Method</div>
                    <div className="text-slate-200 truncate">
                      {latestFrame.metadata.capture_method}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
