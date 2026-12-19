import React from 'react';
import { Monitor } from 'lucide-react';
import type { MonitorDescriptor } from './types';

export interface MonitorSelectorProps {
  monitors: MonitorDescriptor[];
  selectedMonitorId: string | null;
  onSelect: (monitorId: string) => void;
  isLoading: boolean;
  isDisconnected: boolean;
}

export const MonitorSelector: React.FC<MonitorSelectorProps> = ({
  monitors,
  selectedMonitorId,
  onSelect,
  isLoading,
  isDisconnected,
}) => {
  return (
    <section aria-labelledby="perception-monitors-heading" className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3
          id="perception-monitors-heading"
          className="text-xs font-semibold text-slate-200 tracking-wide"
        >
          Monitors
        </h3>
        <span className="text-[11px] text-slate-500 tabular-nums">
          {isDisconnected ? 'Offline' : `${monitors.length} detected`}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-1.5" aria-busy="true" aria-label="Loading monitors">
          {[0, 1].map((key) => (
            <div
              key={key}
              className="h-[58px] rounded-lg bg-obsidian-850 border border-white/[0.05] animate-pulse"
            />
          ))}
        </div>
      ) : isDisconnected ? (
        <div className="rounded-lg bg-obsidian-950/60 border border-white/[0.06] px-3 py-4 text-xs text-slate-500">
          Connect to the local backend to enumerate Windows displays.
        </div>
      ) : monitors.length === 0 ? (
        <div className="rounded-lg bg-obsidian-950/60 border border-white/[0.06] px-3 py-4 text-xs text-slate-500">
          No displays reported by the capture bridge.
        </div>
      ) : (
        <div className="space-y-1.5" role="radiogroup" aria-label="Select monitor">
          {monitors.map((monitor) => {
            const isSelected = selectedMonitorId === monitor.id;
            return (
              <button
                key={monitor.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelect(monitor.id)}
                className={`w-full text-left flex items-start gap-2.5 px-3 py-2.5 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent ${
                  isSelected
                    ? 'bg-skywin-accent/[0.11] border-skywin-accent/40 text-slate-100'
                    : 'bg-obsidian-850/80 border-white/[0.06] text-slate-300 hover:bg-obsidian-800 hover:border-white/[0.12]'
                }`}
              >
                <Monitor
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    isSelected ? 'text-skywin-accent' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium truncate">
                      Display {monitor.index} · {monitor.name}
                    </span>
                    {monitor.isPrimary && (
                      <span className="text-[11px] text-skywin-accent shrink-0">
                        Primary
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 font-mono tabular-nums">
                    <span>
                      {monitor.width}×{monitor.height}
                    </span>
                    {monitor.refreshRateHz !== undefined && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span>{monitor.refreshRateHz} Hz</span>
                      </>
                    )}
                    {monitor.scalePercent !== undefined && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span>{monitor.scalePercent}%</span>
                      </>
                    )}
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="truncate">{monitor.id}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
