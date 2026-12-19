import React, { useEffect, useState } from 'react';
import { Clock, Cpu, RefreshCw, ShieldAlert } from 'lucide-react';
import { skywinApi } from '../services/api';
import { useSkywinStore } from '../store/useSkywinStore';
import type { NavSection, TaskHistoryItem } from '../types/skywin';

interface PlannedModulePageProps {
  section: Exclude<NavSection, 'workspace' | 'settings'>;
}

export const PlannedModulePage: React.FC<PlannedModulePageProps> = ({ section }) => {
  const { connectionState } = useSkywinStore();
  const [tasks, setTasks] = useState<TaskHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const result = await skywinApi.listTasks();
      if (result.ok && result.data) {
        setTasks(result.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (section === 'activity' && connectionState === 'connected') {
      void loadTasks();
    }
  }, [section, connectionState]);

  if (section === 'activity') {
    return (
      <div className="flex-1 overflow-y-auto px-8 py-7 desktop-grid-bg">
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-xl font-semibold text-slate-100">
                Session Task Log
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Tasks received by the local FastAPI backend during the current session.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadTasks()}
              disabled={connectionState !== 'connected' || loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-750 border border-white/[0.08] disabled:opacity-40 text-xs font-medium text-slate-200 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {tasks.length === 0 ? (
            <div className="rounded-2xl bg-obsidian-850 border border-white/[0.07] p-8 text-center">
              <Clock className="w-6 h-6 text-slate-500 mx-auto mb-3" />
              <div className="text-sm font-medium text-slate-300">No tasks recorded yet</div>
              <p className="text-xs text-slate-500 mt-1">
                {connectionState === 'connected'
                  ? 'Submit a task from the Workspace to inspect its backend log entry here.'
                  : 'Connect to the local backend to inspect session task history.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks
                .slice()
                .reverse()
                .map((task) => (
                  <div
                    key={task.task_id}
                    className="rounded-xl bg-obsidian-850 border border-white/[0.07] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-skywin-accent">{task.task_id}</span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300 uppercase text-[10px]">
                          Placeholder
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07] text-slate-400 uppercase font-mono text-[10px]">
                          {task.status}
                        </span>
                      </div>
                      <span className="font-mono text-slate-500">
                        {new Date(task.received_at).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-100">{task.prompt}</p>
                    <p className="text-xs text-slate-400">{task.response_message}</p>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const content =
    section === 'models'
      ? {
          icon: Cpu,
          title: 'Local Model Management',
          subtitle:
            'Planned module for discovering, loading, and configuring fully local language, vision, and speech models stored under models/.',
          items: [
            'Local LLM runtime adapter (models/llm/)',
            'Local vision / screen understanding model (models/vision/)',
            'Local STT & TTS speech pipeline (models/speech/)',
          ],
        }
      : {
          icon: ShieldAlert,
          title: 'Safety, Approvals & Recovery',
          subtitle:
            'Planned module for action risk gating, human-in-the-loop approval prompts, global emergency stop hotkeys, and state recovery.',
          items: [
            'Action risk tiers and default-deny policies',
            'Interactive approval drawer for sensitive OS actions',
            'System-wide emergency stop hotkey routed to the Windows bridge',
          ],
        };

  const Icon = content.icon;

  return (
    <div className="flex-1 overflow-y-auto px-8 py-7 desktop-grid-bg">
      <div className="max-w-2xl mx-auto mt-6 rounded-2xl bg-obsidian-850 border border-white/[0.07] p-7 space-y-5">
        <div className="w-11 h-11 rounded-xl bg-skywin-accent/10 border border-skywin-accent/25 flex items-center justify-center">
          <Icon className="w-5 h-5 text-skywin-accent" />
        </div>
        <div>
          <span className="inline-flex px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-2">
            Planned — Beyond Phase 1
          </span>
          <h1 className="font-display text-xl font-semibold text-slate-100">{content.title}</h1>
          <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">{content.subtitle}</p>
        </div>
        <ul className="space-y-2 pt-2 border-t border-white/[0.06] text-xs text-slate-300">
          {content.items.map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-skywin-accent/70" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
