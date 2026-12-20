import React, { useRef, useEffect } from 'react';
import { Loader2, SendHorizonal, Trash2 } from 'lucide-react';

interface TaskComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  canClear: boolean;
  isSending: boolean;
  isConnected: boolean;
}

const MAX_LENGTH = 8000;

export const TaskComposer: React.FC<TaskComposerProps> = ({
  value,
  onChange,
  onSubmit,
  onClear,
  canClear,
  isSending,
  isConnected,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (value.trim() && isConnected && !isSending) {
        onSubmit();
      }
    }
  };

  const canSend = value.trim().length > 0 && isConnected && !isSending;

  return (
    <div className="shrink-0 px-6 pb-5 pt-3 border-t border-white/[0.06] bg-obsidian-900/75 backdrop-blur-md">
      <div className="max-w-3xl mx-auto">
        <div className="rounded-2xl bg-obsidian-850 border border-white/[0.09] focus-within:border-skywin-accent/45 focus-within:shadow-accent transition-all px-3.5 pt-2.5 pb-2">
          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={MAX_LENGTH}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isConnected
                ? 'Local AI inference is not configured yet (submissions return a placeholder response)...'
                : 'Start the local Python backend to test task intake...'
            }
            className="w-full resize-none bg-transparent text-[13.5px] text-slate-100 placeholder:text-slate-500 focus:outline-none leading-relaxed max-h-40"
          />

          <div className="flex items-center justify-between pt-2 mt-1 border-t border-white/[0.05]">
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] font-mono text-[10px] text-slate-400">
                  Enter
                </kbd>{' '}
                to send
              </span>
              <span className="hidden sm:inline">
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] font-mono text-[10px] text-slate-400">
                  Shift+Enter
                </kbd>{' '}
                new line
              </span>
              <span className="font-mono text-slate-600">
                {value.length}/{MAX_LENGTH}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {canClear && (
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200 hover:bg-white/[0.05] transition-colors"
                  title="Clear conversation view"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}

              <button
                type="button"
                disabled={!canSend}
                onClick={onSubmit}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-obsidian-750 disabled:text-slate-500 text-obsidian-950 font-semibold text-xs transition-colors"
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Sending
                  </>
                ) : (
                  <>
                    Send Task
                    <SendHorizonal className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
