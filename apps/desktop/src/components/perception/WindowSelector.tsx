import React, { useMemo, useState } from 'react';
import { AppWindow, Search } from 'lucide-react';
import type { WindowDescriptor } from './types';

export interface WindowSelectorProps {
  windows: WindowDescriptor[];
  selectedWindowHandle: string | null;
  onSelect: (windowHandle: string) => void;
  isLoading: boolean;
  isDisconnected: boolean;
}

export const WindowSelector: React.FC<WindowSelectorProps> = ({
  windows,
  selectedWindowHandle,
  onSelect,
  isLoading,
  isDisconnected,
}) => {
  const [query, setQuery] = useState('');
  const [showMinimized, setShowMinimized] = useState(true);

  const visibleWindows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return windows.filter((win) => {
      if (!win.isVisible) return false;
      if (!showMinimized && win.isMinimized) return false;
      if (!normalized) return true;
      return (
        win.title.toLowerCase().includes(normalized) ||
        win.processName.toLowerCase().includes(normalized) ||
        String(win.processId).includes(normalized)
      );
    });
  }, [query, showMinimized, windows]);

  const minimizedCount = useMemo(
    () => windows.filter((win) => win.isVisible && win.isMinimized).length,
    [windows]
  );

  return (
    <section aria-labelledby="perception-windows-heading" className="space-y-2.5 flex-1 flex flex-col min-h-0">
      <div className="flex items-center justify-between gap-2">
        <h3
          id="perception-windows-heading"
          className="text-xs font-semibold text-slate-200 tracking-wide"
        >
          Open Windows
        </h3>
        <span className="text-[11px] text-slate-500 tabular-nums">
          {isDisconnected ? 'Offline' : `${visibleWindows.length} shown`}
        </span>
      </div>

      <div className="space-y-2">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={isDisconnected || isLoading}
            placeholder="Filter by title, app, or PID..."
            aria-label="Filter open windows"
            className="w-full rounded-lg bg-obsidian-950/75 border border-white/[0.08] pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-skywin-accent/50 disabled:opacity-50"
          />
        </div>

        {minimizedCount > 0 && !isDisconnected && (
          <label className="inline-flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showMinimized}
              onChange={(e) => setShowMinimized(e.target.checked)}
              className="rounded border-white/20 bg-obsidian-950 text-skywin-accent focus:ring-skywin-accent focus:ring-offset-0"
            />
            <span>Include minimized ({minimizedCount})</span>
          </label>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
        {isLoading ? (
          <div className="space-y-1.5" aria-busy="true" aria-label="Loading open windows">
            {[0, 1, 2, 3].map((key) => (
              <div
                key={key}
                className="h-[52px] rounded-lg bg-obsidian-850 border border-white/[0.05] animate-pulse"
              />
            ))}
          </div>
        ) : isDisconnected ? (
          <div className="rounded-lg bg-obsidian-950/60 border border-white/[0.06] px-3 py-4 text-xs text-slate-500">
            Window list unavailable while disconnected from the local backend.
          </div>
        ) : visibleWindows.length === 0 ? (
          <div className="rounded-lg bg-obsidian-950/60 border border-white/[0.06] px-3 py-5 text-center space-y-1">
            <div className="text-xs font-medium text-slate-400">
              {windows.length === 0
                ? 'No open windows detected'
                : 'No matching windows'}
            </div>
            {query.trim() && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-[11px] text-skywin-accent hover:underline"
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-1" role="radiogroup" aria-label="Select open window">
            {visibleWindows.map((win) => {
              const isSelected = selectedWindowHandle === win.handle;
              return (
                <button
                  key={win.handle}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelect(win.handle)}
                  className={`w-full text-left flex items-start gap-2.5 px-3 py-2 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-skywin-accent ${
                    isSelected
                      ? 'bg-skywin-accent/[0.11] border-skywin-accent/40 text-slate-100'
                      : 'bg-obsidian-850/60 border-white/[0.05] text-slate-300 hover:bg-obsidian-800 hover:border-white/[0.12]'
                  }`}
                >
                  <AppWindow
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      isSelected
                        ? 'text-skywin-accent'
                        : win.isMinimized
                          ? 'text-slate-600'
                          : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">
                      {win.title || '(Untitled window)'}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span className="truncate font-mono">{win.processName}</span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        PID {win.processId}
                      </span>
                      {win.isActive && (
                        <>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-emerald-300/90 shrink-0">Active</span>
                        </>
                      )}
                      {win.isMinimized && (
                        <>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-amber-300/90 shrink-0">Minimized</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
