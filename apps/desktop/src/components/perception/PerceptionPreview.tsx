import React, { useCallback, useMemo, useState } from 'react';
import {
  MOCK_ERROR,
  MOCK_MONITORS,
  MOCK_WINDOWS,
  createMockMetadata,
} from './mockData';
import { PerceptionPanel } from './PerceptionPanel';
import type {
  CaptureState,
  CaptureTarget,
  PerceptionConnectionState,
  PerceptionError,
  PreviewScenario,
} from './types';

const SCENARIOS: { id: PreviewScenario; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'paused', label: 'Paused' },
  { id: 'ready', label: 'Idle / Ready' },
  { id: 'loading', label: 'Loading' },
  { id: 'empty', label: 'Empty' },
  { id: 'disconnected', label: 'Disconnected' },
  { id: 'error', label: 'Error' },
];

/**
 * Interactive component-development preview harness for PerceptionPanel.
 * Uses strictly labeled mock data — zero backend calls and zero real capture.
 */
export const PerceptionPreview: React.FC = () => {
  const [scenario, setScenario] = useState<PreviewScenario>('active');
  const [selectedTarget, setSelectedTarget] = useState<CaptureTarget | null>({
    kind: 'window',
    id: MOCK_WINDOWS[0].handle,
  });
  const [captureState, setCaptureState] = useState<CaptureState>('active');
  const [connectionState, setConnectionState] =
    useState<PerceptionConnectionState>('connected');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<PerceptionError | null>(null);
  const [frameIndex, setFrameIndex] = useState(142);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>(() =>
    new Date().toISOString()
  );

  const applyScenario = useCallback((next: PreviewScenario) => {
    setScenario(next);
    setError(null);
    setIsLoading(false);

    switch (next) {
      case 'ready':
        setConnectionState('connected');
        setCaptureState('idle');
        setSelectedTarget((prev) => prev ?? { kind: 'monitor', id: MOCK_MONITORS[0].id });
        break;
      case 'active':
        setConnectionState('connected');
        setCaptureState('active');
        setSelectedTarget((prev) => prev ?? { kind: 'window', id: MOCK_WINDOWS[0].handle });
        break;
      case 'paused':
        setConnectionState('connected');
        setCaptureState('paused');
        setSelectedTarget((prev) => prev ?? { kind: 'window', id: MOCK_WINDOWS[0].handle });
        break;
      case 'loading':
        setConnectionState('connected');
        setCaptureState('idle');
        setIsLoading(true);
        break;
      case 'empty':
        setConnectionState('connected');
        setCaptureState('idle');
        setSelectedTarget(null);
        break;
      case 'disconnected':
        setConnectionState('disconnected');
        setCaptureState('idle');
        break;
      case 'error':
        setConnectionState('connected');
        setCaptureState('error');
        setError({ ...MOCK_ERROR, timestamp: new Date().toISOString() });
        break;
    }
  }, []);

  const monitors = scenario === 'empty' || scenario === 'disconnected' ? [] : MOCK_MONITORS;
  const windows = scenario === 'empty' || scenario === 'disconnected' ? [] : MOCK_WINDOWS;

  const metadata = useMemo(() => {
    if (
      connectionState !== 'connected' ||
      isLoading ||
      captureState === 'idle' ||
      captureState === 'error' ||
      !selectedTarget
    ) {
      return null;
    }

    if (selectedTarget.kind === 'monitor') {
      const monitor = monitors.find((m) => m.id === selectedTarget.id);
      return monitor ? createMockMetadata(monitor.width, monitor.height, frameIndex) : null;
    }

    const win = windows.find((w) => w.handle === selectedTarget.id);
    const width = win?.bounds?.width ?? 1280;
    const height = win?.bounds?.height ?? 720;
    return win ? createMockMetadata(width, height, frameIndex) : null;
  }, [captureState, connectionState, frameIndex, isLoading, monitors, selectedTarget, windows]);

  const handleSelectMonitor = (monitorId: string) => {
    setSelectedTarget({ kind: 'monitor', id: monitorId });
    if (captureState === 'error') {
      setError(null);
      setCaptureState('idle');
    }
  };

  const handleSelectWindow = (windowHandle: string) => {
    setSelectedTarget({ kind: 'window', id: windowHandle });
    if (captureState === 'error') {
      setError(null);
      setCaptureState('idle');
    }
  };

  const handleStartCapture = (target: CaptureTarget) => {
    setSelectedTarget(target);
    setError(null);
    setCaptureState('active');
    setScenario('active');
    setFrameIndex((n) => n + 1);
  };

  const handlePauseCapture = () => {
    setCaptureState('paused');
    setScenario('paused');
  };

  const handleResumeCapture = () => {
    setCaptureState('active');
    setScenario('active');
    setFrameIndex((n) => n + 1);
  };

  const handleStopCapture = () => {
    setCaptureState('idle');
    setScenario('ready');
  };

  const handleRefreshSources = () => {
    setLastRefreshedAt(new Date().toISOString());
    if (scenario === 'disconnected' || scenario === 'error' || scenario === 'loading') {
      applyScenario('ready');
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-obsidian-950 text-slate-100 overflow-hidden">
      {/* Dev harness state switcher */}
      <div className="shrink-0 px-5 py-2 border-b border-white/[0.06] bg-obsidian-950 flex flex-wrap items-center justify-between gap-3">
        <div className="text-[11px] text-slate-400">
          <span className="font-semibold text-slate-200">Component Preview Harness</span>
          <span className="mx-2 text-slate-700" aria-hidden="true">
            ·
          </span>
          <span>Simulate UI state (mock data only)</span>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-obsidian-900 border border-white/[0.06]"
          role="group"
          aria-label="Preview state selector"
        >
          {SCENARIOS.map((item) => {
            const active = scenario === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => applyScenario(item.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent ${
                  active
                    ? 'bg-obsidian-800 text-sky-200 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <PerceptionPanel
          connectionState={connectionState}
          captureState={captureState}
          isLoading={isLoading}
          isMockData
          monitors={monitors}
          windows={windows}
          selectedTarget={selectedTarget}
          previewImageUrl={null}
          metadata={metadata}
          error={error}
          lastRefreshedAt={lastRefreshedAt}
          onSelectMonitor={handleSelectMonitor}
          onSelectWindow={handleSelectWindow}
          onStartCapture={handleStartCapture}
          onPauseCapture={handlePauseCapture}
          onResumeCapture={handleResumeCapture}
          onStopCapture={handleStopCapture}
          onRefreshSources={handleRefreshSources}
          onRetryConnection={() => applyScenario('ready')}
        />
      </div>
    </div>
  );
};
