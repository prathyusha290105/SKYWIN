import React, { useEffect, useState } from 'react';
import { Minus, ShieldCheck, Square, Copy, X } from 'lucide-react';
import { useSkywinStore } from '../store/useSkywinStore';

export const TitleBar: React.FC = () => {
  const { connectionState, latencyMs } = useSkywinStore();
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const bridge = window.skywin;
    if (!bridge) return;

    void bridge.isWindowMaximized().then(setIsMaximized);
    return bridge.onWindowStateChange(({ isMaximized: maximized }) => {
      setIsMaximized(maximized);
    });
  }, []);

  const statusConfig = {
    connected: {
      dot: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]',
      label: latencyMs !== null ? `Local Core · ${latencyMs}ms` : 'Local Core Connected',
      text: 'text-emerald-300',
    },
    connecting: {
      dot: 'bg-amber-400 animate-pulse',
      label: 'Connecting to 127.0.0.1...',
      text: 'text-amber-300',
    },
    disconnected: {
      dot: 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.65)]',
      label: 'Backend Offline',
      text: 'text-rose-300',
    },
  }[connectionState];

  return (
    <header className="app-drag h-10 shrink-0 flex items-center justify-between bg-obsidian-950 border-b border-white/[0.06] pl-3.5 pr-0 select-none z-20">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-5 h-5 rounded-md bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-[0_0_12px_rgba(56,189,248,0.35)]">
          <div className="w-2 h-2 rounded-[2px] bg-obsidian-950 rotate-45" />
        </div>
        <span className="font-display font-semibold tracking-[0.14em] text-[12px] text-slate-100">
          SKYWIN
        </span>
        <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07] text-[10px] font-medium tracking-wider uppercase text-slate-400">
          <ShieldCheck className="w-2.5 h-2.5 text-skywin-accent" />
          Local Only
        </span>
        <span className="hidden md:inline-block text-[11px] text-slate-600">·</span>
        <span className="hidden md:inline-block text-[11px] text-slate-500 font-mono">
          Phase 2 · Desktop Perception
        </span>
      </div>

      <div className="flex items-center h-full">
        <div className="app-no-drag flex items-center gap-2 px-2.5 py-1 mr-2 rounded-full bg-white/[0.03] border border-white/[0.06]">
          <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`} />
          <span className={`text-[11px] font-medium ${statusConfig.text}`}>{statusConfig.label}</span>
        </div>

        {window.skywin && (
          <div className="app-no-drag flex items-center h-full">
            <button
              type="button"
              onClick={() => void window.skywin?.windowMinimize()}
              className="w-11 h-full flex items-center justify-center text-slate-400 hover:bg-white/[0.06] hover:text-slate-100 transition-colors"
              aria-label="Minimize window"
              title="Minimize"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void window.skywin?.windowToggleMaximize()}
              className="w-11 h-full flex items-center justify-center text-slate-400 hover:bg-white/[0.06] hover:text-slate-100 transition-colors"
              aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
              title={isMaximized ? 'Restore' : 'Maximize'}
            >
              {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => void window.skywin?.windowClose()}
              className="w-11 h-full flex items-center justify-center text-slate-400 hover:bg-rose-600 hover:text-white transition-colors"
              aria-label="Close window"
              title="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
