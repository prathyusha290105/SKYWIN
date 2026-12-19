import React from 'react';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { useBackendMonitor } from './hooks/useBackendMonitor';
import { PerceptionPage } from './pages/PerceptionPage';
import { PlannedModulePage } from './pages/PlannedModulePage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { SkywinProvider, useSkywinStore } from './store/useSkywinStore';

const SkywinShell: React.FC = () => {
  const { activeSection } = useSkywinStore();
  const { checkNow } = useBackendMonitor();

  return (
    <div className="h-screen w-screen flex flex-col bg-obsidian-950 text-slate-100 overflow-hidden border border-white/[0.06]">
      <TitleBar />
      <div className="flex-1 flex min-h-0 min-w-0">
        <Sidebar />
        <main className="flex-1 flex flex-col min-h-0 min-w-0 bg-obsidian-950">
          {activeSection === 'workspace' && <WorkspacePage onRefresh={checkNow} />}
          {activeSection === 'perception' && <PerceptionPage onRefreshGlobal={checkNow} />}
          {activeSection === 'settings' && <SettingsPage onRefresh={checkNow} />}
          {(activeSection === 'activity' ||
            activeSection === 'models' ||
            activeSection === 'safety') && <PlannedModulePage section={activeSection} />}
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <SkywinProvider>
      <SkywinShell />
    </SkywinProvider>
  );
};

export default App;
