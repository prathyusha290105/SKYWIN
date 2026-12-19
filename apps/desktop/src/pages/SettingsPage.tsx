import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { skywinApi } from '../services/api';
import { useSkywinStore } from '../store/useSkywinStore';
import type { AppInfo } from '../types/skywin';

interface SettingsPageProps {
  onRefresh: () => Promise<void>;
}

const POLL_OPTIONS = [
  { label: '2 seconds', value: 2000 },
  { label: '4 seconds (default)', value: 4000 },
  { label: '10 seconds', value: 10000 },
];

export const SettingsPage: React.FC<SettingsPageProps> = ({ onRefresh }) => {
  const { connectionState, health, latencyMs, pollIntervalMs, setPollIntervalMs } =
    useSkywinStore();
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    void skywinApi.getAppInfo().then(setAppInfo);
  }, []);

  const handleTest = async () => {
    setTesting(true);
    try {
      await onRefresh();
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-8 py-7 desktop-grid-bg">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-100">Settings</h1>
          <p className="text-sm text-slate-400 mt-1">
            Local runtime diagnostics, security posture, and health polling preferences.
          </p>
        </div>

        {/* Backend Connection */}
        <section className="rounded-2xl bg-obsidian-850 border border-white/[0.07] p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Local Backend Connection</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Communication is strictly pinned to the Windows loopback interface.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleTest()}
              disabled={testing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-750 border border-white/[0.08] text-xs font-medium text-slate-200 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              Test Connection
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-obsidian-900/70 border border-white/[0.05] p-3">
              <div className="text-slate-500">Backend URL</div>
              <div className="font-mono text-slate-200 mt-1">
                {appInfo?.backendUrl ?? 'http://127.0.0.1:8765'}
              </div>
            </div>
            <div className="rounded-xl bg-obsidian-900/70 border border-white/[0.05] p-3">
              <div className="text-slate-500">Status & Latency</div>
              <div className="flex items-center gap-1.5 mt-1 text-slate-200">
                {connectionState === 'connected' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      Connected{latencyMs !== null ? ` (${latencyMs} ms)` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5 text-rose-400" />
                    <span>Disconnected</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-white/[0.05] flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-200">Health Check Interval</div>
              <div className="text-[11px] text-slate-500">
                Controls how often the desktop checks GET /health and /api/v1/status.
              </div>
            </div>
            <select
              value={pollIntervalMs}
              onChange={(e) => setPollIntervalMs(Number(e.target.value))}
              className="rounded-lg bg-obsidian-900 border border-white/[0.1] px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-skywin-accent/50"
            >
              {POLL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Security Posture */}
        <section className="rounded-2xl bg-obsidian-850 border border-white/[0.07] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-100">Security Posture</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
            {[
              {
                label: 'Context Isolation',
                value: appInfo?.security.contextIsolation ? 'Enabled' : 'Browser preview',
                ok: true,
              },
              {
                label: 'Node Integration',
                value: appInfo?.security.nodeIntegration ? 'Enabled' : 'Disabled',
                ok: !appInfo?.security.nodeIntegration,
              },
              {
                label: 'Renderer Sandbox',
                value: appInfo?.security.sandbox ? 'Enabled' : 'Disabled',
                ok: Boolean(appInfo?.security.sandbox),
              },
              {
                label: 'Cloud AI APIs',
                value: 'None (Local Only)',
                ok: true,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-xl bg-obsidian-900/70 border border-white/[0.05] px-3.5 py-2.5"
              >
                <span className="text-slate-400">{item.label}</span>
                <span
                  className={`font-medium ${item.ok ? 'text-emerald-300' : 'text-rose-300'}`}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Runtime Metadata */}
        <section className="rounded-2xl bg-obsidian-850 border border-white/[0.07] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">Runtime Information</h2>
          <div className="grid sm:grid-cols-2 gap-y-2 gap-x-6 text-xs">
            <div className="flex justify-between py-1 border-b border-white/[0.04]">
              <span className="text-slate-500">Desktop App</span>
              <span className="font-mono text-slate-300">v{appInfo?.version ?? '0.1.0'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/[0.04]">
              <span className="text-slate-500">Backend Service</span>
              <span className="font-mono text-slate-300">
                {health ? `v${health.version}` : 'Offline'}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/[0.04]">
              <span className="text-slate-500">Electron</span>
              <span className="font-mono text-slate-300">
                {appInfo?.electronVersion ?? '—'}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/[0.04]">
              <span className="text-slate-500">Platform</span>
              <span className="font-mono text-slate-300">{appInfo?.platform ?? '—'}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
