import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Info,
  ShieldCheck,
  Terminal,
  User,
} from 'lucide-react';
import { useSkywinStore } from '../store/useSkywinStore';

interface ConversationViewProps {
  onSelectSuggestion: (prompt: string) => void;
  onRetryConnection: () => Promise<void>;
}

const SAMPLE_PROMPTS = [
  'Verify local FastAPI backend and task intake connectivity',
  'Inspect current SKYWIN Phase 2 capabilities and bridge status',
  'Test placeholder task logging before local LLM setup',
];

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export const ConversationView: React.FC<ConversationViewProps> = ({
  onSelectSuggestion,
  onRetryConnection,
}) => {
  const { messages, connectionState, lastError } = useSkywinStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  return (
    <div className="flex-1 overflow-y-auto px-6 py-5 desktop-grid-bg">
      <div className="max-w-3xl mx-auto space-y-4">
        {connectionState === 'disconnected' && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3.5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-rose-200">
                  Local Python Backend Unavailable
                </div>
                <p className="text-xs text-rose-200/80 mt-0.5 break-words">
                  {lastError ?? 'Could not reach http://127.0.0.1:8765/health.'}
                </p>
                <p className="text-[11px] text-slate-400 mt-2 font-mono">
                  Start backend: <span className="text-slate-200">./scripts/dev-backend.ps1</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onRetryConnection()}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-xs font-medium text-rose-100 transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="pt-10 pb-6 flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400/20 to-blue-600/20 border border-skywin-accent/30 flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.18)] mb-4">
              <div className="w-4 h-4 rounded-sm bg-skywin-accent rotate-45 shadow-[0_0_12px_rgba(56,189,248,0.6)]" />
            </div>

            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
              SKYWIN Local Workspace
            </h1>
            <p className="text-sm text-slate-400 mt-2 max-w-md leading-relaxed">
              Your local Windows desktop infrastructure is connected and ready. SKYWIN can
              currently enumerate desktop windows and displays and capture screenshots on demand.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
              <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              Desktop perception is operational. Local AI inference and autonomous task execution are not yet configured.
            </div>

            <div className="mt-7 w-full max-w-xl grid gap-2 text-left">
              {SAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSelectSuggestion(prompt)}
                  className="group flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-obsidian-850/90 hover:bg-obsidian-800 border border-white/[0.06] hover:border-skywin-accent/30 transition-all"
                >
                  <span className="flex items-center gap-2.5 text-[13px] text-slate-300 group-hover:text-slate-100">
                    <Terminal className="w-3.5 h-3.5 text-skywin-accent/70 shrink-0" />
                    {prompt}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-skywin-accent transition-colors shrink-0" />
                </button>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500/80" />
                No cloud AI dependencies
              </span>
              <span>·</span>
              <span>Loopback only (`127.0.0.1`)</span>
              <span>·</span>
              <span>Context isolation enabled</span>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-sky-500/[0.14] border border-sky-400/25 px-4 py-3 shadow-sm">
                    <div className="flex items-center justify-end gap-2 mb-1 text-[11px] text-sky-300/80">
                      <span>You</span>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono">{formatTime(msg.timestamp)}</span>
                      <User className="w-3 h-3" />
                    </div>
                    <p className="text-[13.5px] text-slate-100 whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </p>
                  </div>
                </div>
              );
            }

            if (msg.role === 'system') {
              return (
                <div key={msg.id} className="flex justify-center">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.07] text-[11.5px] text-slate-400">
                    <Info className="w-3.5 h-3.5 text-skywin-accent shrink-0" />
                    <span>{msg.content}</span>
                    <span className="font-mono text-slate-600">{formatTime(msg.timestamp)}</span>
                  </div>
                </div>
              );
            }

            if (msg.role === 'error') {
              return (
                <div
                  key={msg.id}
                  className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 flex items-start gap-3"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-rose-200 mb-0.5">
                      Request Failed · {formatTime(msg.timestamp)}
                    </div>
                    <p className="text-[13px] text-rose-100/90 break-words">{msg.content}</p>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-obsidian-850 border border-white/[0.07] px-4 py-3 shadow-surface">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5 text-[11px]">
                    <Bot className="w-3.5 h-3.5 text-skywin-accent" />
                    <span className="font-semibold text-slate-200">SKYWIN Backend</span>
                    {msg.isPlaceholder && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-500/25 text-[10px] font-medium uppercase tracking-wider text-amber-300">
                        Placeholder
                      </span>
                    )}
                    {msg.status && (
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07] text-[10px] font-mono uppercase text-slate-400">
                        {msg.status}
                      </span>
                    )}
                    <span className="font-mono text-slate-500">{formatTime(msg.timestamp)}</span>
                  </div>
                  <p className="text-[13.5px] text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {msg.content}
                  </p>
                  {msg.taskId && (
                    <div className="mt-2 pt-2 border-t border-white/[0.05] text-[11px] font-mono text-slate-500">
                      ID: <span className="text-slate-400">{msg.taskId}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};
