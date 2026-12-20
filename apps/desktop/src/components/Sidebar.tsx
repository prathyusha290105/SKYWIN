import React from 'react';
import {
  Activity,
  Cpu,
  Eye,
  MessageSquare,
  PanelRight,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { useSkywinStore } from '../store/useSkywinStore';
import type { NavSection } from '../types/skywin';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'workspace', label: 'Workspace', icon: MessageSquare },
  { id: 'perception', label: 'Perception', icon: Eye, badge: 'Live' },
  { id: 'activity', label: 'Activity', icon: Activity, badge: 'Log' },
  { id: 'models', label: 'Models', icon: Cpu, badge: 'Plan' },
  { id: 'safety', label: 'Safety', icon: ShieldAlert, badge: 'Plan' },
];

export const Sidebar: React.FC = () => {
  const { activeSection, setActiveSection, showReadinessPanel, setShowReadinessPanel } =
    useSkywinStore();

  return (
    <aside className="w-[212px] shrink-0 bg-obsidian-900/95 border-r border-white/[0.06] flex flex-col justify-between p-2.5 select-none">
      <div className="space-y-4">
        <div className="px-2 pt-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Desktop Agent
          </div>
        </div>

        <nav className="space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-all ${
                  isActive
                    ? 'bg-skywin-accent/[0.12] text-sky-200 ring-1 ring-inset ring-skywin-accent/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${isActive ? 'text-skywin-accent' : 'text-slate-500'}`}
                  />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.04] text-slate-500 border border-white/[0.05]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1 pt-2 border-t border-white/[0.06]">
        {activeSection === 'workspace' && (
          <button
            type="button"
            onClick={() => setShowReadinessPanel(!showReadinessPanel)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-all ${
              showReadinessPanel
                ? 'text-slate-200 bg-white/[0.05]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
            }`}
          >
            <PanelRight className="w-4 h-4 text-slate-500" />
            <span>System Panel</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveSection('settings')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-all ${
            activeSection === 'settings'
              ? 'bg-skywin-accent/[0.12] text-sky-200 ring-1 ring-inset ring-skywin-accent/25'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
          }`}
        >
          <Settings
            className={`w-4 h-4 ${
              activeSection === 'settings' ? 'text-skywin-accent' : 'text-slate-500'
            }`}
          />
          <span>Settings</span>
        </button>

        <div className="px-2.5 pt-2 pb-1">
          <div className="rounded-lg bg-obsidian-950/70 border border-white/[0.05] px-2.5 py-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500">Version</span>
              <span className="font-mono text-slate-300">v0.1.0</span>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-1">
              <span className="text-slate-500">Inference</span>
              <span className="text-slate-400 font-medium">Not configured</span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
