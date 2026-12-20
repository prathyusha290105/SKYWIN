import React from 'react';
import {
  CameraOff,
  Cpu,
  Eye,
  Mic,
  MonitorCog,
  Server,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { useSkywinStore } from '../store/useSkywinStore';

function formatUptime(seconds: number | undefined): string {
  if (seconds === undefined) return '—';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export const ReadinessPanel: React.FC = () => {
  const { connectionState, health, agentStatus, latencyMs, lastCheckedAt } = useSkywinStore();
  const isConnected = connectionState === 'connected';
  const models = agentStatus?.models_loaded ?? health?.models_loaded;

  return (
    <aside className="hidden xl:flex w-[264px] shrink-0 flex-col border-l border-white/[0.06] bg-obsidian-900/70 p-4 gap-4 overflow-y-auto">
      <div>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          System Readiness
        </h2>
        <p className="text-[11.5px] text-slate-500 mt-1">
          Live status of local SKYWIN subsystems.
        </p>
      </div>

      {/* Backend Card */}
      <div className="rounded-xl bg-obsidian-850 border border-white/[0.06] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
            <Server className="w-3.5 h-3.5 text-skywin-accent" />
            FastAPI Backend
          </div>
          <span
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
              isConnected
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                : 'bg-rose-500/10 text-rose-300 border-rose-500/25'
            }`}
          >
            {isConnected ? 'Online' : 'Offline'}
          </span>
        </div>
        <div className="space-y-1.5 text-[11.5px]">
          <div className="flex justify-between">
            <span className="text-slate-500">Endpoint</span>
            <span className="font-mono text-slate-300">127.0.0.1:8765</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Latency</span>
            <span className="font-mono text-slate-300">
              {latencyMs !== null ? `${latencyMs} ms` : '—'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Uptime</span>
            <span className="font-mono text-slate-300">
              {formatUptime(agentStatus?.uptime_seconds)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Tasks Logged</span>
            <span className="font-mono text-slate-300">{agentStatus?.task_count ?? '—'}</span>
          </div>
        </div>
      </div>

      {/* Screen & Windows Bridge */}
      <div className="rounded-xl bg-obsidian-850 border border-white/[0.06] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
            <MonitorCog className="w-3.5 h-3.5 text-skywin-accent" />
            Windows Bridge
          </div>
          <span
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
              agentStatus?.windows_bridge_connected
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                : 'bg-white/[0.04] text-slate-400 border-white/[0.06]'
            }`}
          >
            {agentStatus?.windows_bridge_connected ? 'Connected' : 'Offline'}
          </span>
        </div>
        <div className="space-y-2 text-[11.5px]">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-500">
              <CameraOff className="w-3 h-3" /> Screen Capture
            </span>
            <span
              className={
                agentStatus?.screen_capture_active
                  ? 'text-rose-300 font-medium'
                  : 'text-slate-400'
              }
            >
              {agentStatus?.screen_capture_active ? 'Active' : 'Inactive'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Window Enum</span>
            <span className="text-slate-300">
              {agentStatus?.windows_bridge_connected ? 'Ready' : 'Offline'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Input Control</span>
            <span className="text-slate-400">Disabled</span>
          </div>
        </div>
      </div>

      {/* Local Models */}
      <div className="rounded-xl bg-obsidian-850 border border-white/[0.06] p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
          <Cpu className="w-3.5 h-3.5 text-slate-400" />
          Local Models
        </div>
        <div className="space-y-2 text-[11.5px]">
          {[
            { label: 'Language model', loaded: Boolean(models?.llm), icon: Cpu },
            { label: 'Vision model', loaded: Boolean(models?.vision), icon: Eye },
            { label: 'Speech-to-text', loaded: Boolean(models?.speech_stt), icon: Mic },
            { label: 'Text-to-speech', loaded: Boolean(models?.speech_tts), icon: Volume2 },
          ].map(({ label, loaded, icon: Icon }) => (
            <div key={label} className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Icon className="w-3 h-3 text-slate-500" />
                {label}
              </span>
              <span
                className={`text-[10.5px] font-medium ${
                  loaded ? 'text-emerald-300' : 'text-slate-500'
                }`}
              >
                {loaded ? 'Ready' : 'Not configured'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Security Summary */}
      <div className="rounded-xl bg-obsidian-850/70 border border-emerald-500/15 p-3.5 space-y-1.5 mt-auto">
        <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
          <ShieldCheck className="w-3.5 h-3.5" />
          Local-Only Security
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Renderer runs isolated with no Node access and no cloud AI SDKs. All traffic stays on
          loopback.
        </p>
        {lastCheckedAt && (
          <div className="pt-1 text-[10px] font-mono text-slate-600">
            Last poll: {new Date(lastCheckedAt).toLocaleTimeString()}
          </div>
        )}
      </div>
    </aside>
  );
};
