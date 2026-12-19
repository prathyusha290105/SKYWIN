import React, { useMemo } from 'react';
import { CaptureControls } from './CaptureControls';
import { CaptureStatusBadge } from './CaptureStatusBadge';
import { MonitorSelector } from './MonitorSelector';
import { ScreenPreviewPanel } from './ScreenPreviewPanel';
import { SelectionMetadata } from './SelectionMetadata';
import { WindowSelector } from './WindowSelector';
import type { PerceptionActions, PerceptionSnapshot } from './types';

export interface PerceptionPanelProps extends PerceptionSnapshot, PerceptionActions {
  /** Optional custom heading; defaults to "Desktop Perception". */
  title?: string;
  /** Optional subtitle displayed below the heading. */
  subtitle?: string;
  /** Optional className applied to the outer container. */
  className?: string;
}

/**
 * SKYWIN Desktop Perception UI module.
 *
 * Completely stateless with respect to global stores and backend APIs:
 * pass live backend state or clearly labeled dev mock fixtures via props.
 */
export const PerceptionPanel: React.FC<PerceptionPanelProps> = ({
  title = 'Desktop Perception',
  subtitle = 'Select a display or open window to inspect and control local screen capture.',
  className = '',
  connectionState,
  captureState,
  isLoading,
  isMockData,
  monitors,
  windows,
  selectedTarget,
  previewImageUrl,
  metadata,
  error,
  lastRefreshedAt,
  onSelectMonitor,
  onSelectWindow,
  onStartCapture,
  onCaptureFrame,
  onPauseCapture,
  onResumeCapture,
  onStopCapture,
  onRefreshSources,
  onConnectBridge,
  onRetryConnection,
}) => {
  const isDisconnected = connectionState === 'disconnected';

  const selectedMonitor = useMemo(() => {
    if (selectedTarget?.kind !== 'monitor') return null;
    return monitors.find((m) => m.id === selectedTarget.id) ?? null;
  }, [monitors, selectedTarget]);

  const selectedWindow = useMemo(() => {
    if (selectedTarget?.kind !== 'window') return null;
    return windows.find((w) => w.handle === selectedTarget.id) ?? null;
  }, [selectedTarget, windows]);

  const handleStart = () => {
    if (!selectedTarget) return;
    return onStartCapture(selectedTarget);
  };

  return (
    <div
      className={`flex flex-col h-full min-h-0 bg-obsidian-950 text-slate-100 ${className}`}
    >
      {/* Compact desktop header & control bar */}
      <div className="shrink-0 px-5 py-3.5 border-b border-white/[0.06] bg-obsidian-900/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap">
              {title}
            </h2>
            <span className="text-slate-700 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <CaptureStatusBadge
              captureState={captureState}
              connectionState={connectionState}
              isMockData={isMockData}
            />
            {isMockData && (
              <>
                <span className="text-slate-700 hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="text-[11px] font-medium text-amber-300/90 whitespace-nowrap">
                  Mock Data (Dev Only)
                </span>
              </>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5 truncate">{subtitle}</p>
        </div>

        <CaptureControls
          captureState={captureState}
          connectionState={connectionState}
          selectedTarget={selectedTarget}
          isLoading={isLoading}
          onStart={handleStart}
          onCaptureFrame={onCaptureFrame}
          onPause={onPauseCapture}
          onResume={onResumeCapture}
          onStop={onStopCapture}
          onRefresh={onRefreshSources}
          onConnectBridge={onConnectBridge}
        />
      </div>

      {/* Main split layout: source selectors + preview/metadata */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left source selector rail */}
        <aside
          aria-label="Capture sources"
          className="w-full lg:w-[292px] xl:w-[316px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.06] bg-obsidian-900/45 p-4 flex flex-col gap-5 max-h-[340px] lg:max-h-none lg:min-h-0 overflow-hidden"
        >
          <MonitorSelector
            monitors={monitors}
            selectedMonitorId={selectedMonitor?.id ?? null}
            onSelect={onSelectMonitor}
            isLoading={isLoading}
            isDisconnected={isDisconnected}
          />

          <div className="border-t border-white/[0.06]" aria-hidden="true" />

          <WindowSelector
            windows={windows}
            selectedWindowHandle={selectedWindow?.handle ?? null}
            onSelect={onSelectWindow}
            isLoading={isLoading}
            isDisconnected={isDisconnected}
          />
        </aside>

        {/* Right preview viewport + metadata */}
        <div className="flex-1 min-w-0 min-h-0 overflow-y-auto p-5 space-y-6">
          <div className="max-w-5xl mx-auto space-y-6">
            <ScreenPreviewPanel
              connectionState={connectionState}
              captureState={captureState}
              isLoading={isLoading}
              isMockData={isMockData}
              selectedMonitor={selectedMonitor}
              selectedWindow={selectedWindow}
              previewImageUrl={previewImageUrl}
              metadata={metadata}
              error={error}
              onStartCapture={selectedTarget ? handleStart : undefined}
              onCaptureFrame={onCaptureFrame}
              onResumeCapture={onResumeCapture}
              onRetry={
                isDisconnected
                  ? onConnectBridge ?? onRetryConnection ?? onRefreshSources
                  : onRefreshSources
              }
            />

            <SelectionMetadata
              selectedMonitor={selectedMonitor}
              selectedWindow={selectedWindow}
              metadata={metadata}
              isMockData={isMockData}
            />

            {lastRefreshedAt && !isDisconnected && (
              <div className="text-[11px] text-slate-500 font-mono tabular-nums pt-1">
                Sources updated{' '}
                {new Date(lastRefreshedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
