import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  FileText,
  Layers,
  Menu,
  Plus,
  Shield,
  User,
  X,
} from 'lucide-react';
import {
  BackgroundTask,
  DeviceTelemetryState,
  NavView,
  SessionProfile,
  TargetApp,
  WorkspaceState,
} from './types/scheduler';
import { createSeedWorkspace } from './data/seedData';
import {
  PRIORITY_BASE_WEIGHTS,
  stepSchedulerTick,
  triggerTaskNow,
} from './engine/policyEngine';
import { useDeviceTelemetrySync } from './hooks/useDeviceTelemetrySync';
import {
  loadActiveSessionId,
  loadSessions,
  loadWorkspace,
  saveActiveSessionId,
  saveSessions,
  saveWorkspace,
} from './utils/storage';
import { TelemetryBar } from './components/TelemetryBar';
import { OverviewView } from './components/OverviewView';
import { RegistryView } from './components/RegistryView';
import { LogsView } from './components/LogsView';
import { PolicyView } from './components/PolicyView';
import { TaskInspectorDrawer } from './components/TaskInspectorDrawer';
import { SessionDrawer } from './components/SessionDrawer';
import { SignInScreen } from './components/SignInScreen';
import { BrandMark } from './components/BrandMark';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

const NAV_ITEMS: { id: NavView; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Worker Queue', Icon: Activity },
  { id: 'registry', label: 'App Registry', Icon: Layers },
  { id: 'logs', label: 'Execution Logs', Icon: FileText },
  { id: 'policy', label: 'Policy Engine', Icon: Shield },
];

export default function App() {
  const [sessions, setSessions] = useState<SessionProfile[]>(() => loadSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => loadActiveSessionId());
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => {
    const id = loadActiveSessionId() ?? loadSessions()[0].id;
    return loadWorkspace(id);
  });

  const [activeView, setActiveView] = useState<NavView>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [inspectorState, setInspectorState] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    taskId: string | null;
  }>({ isOpen: false, mode: 'create', taskId: null });

  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);

  const handleNavigate = useCallback((view: NavView) => {
    setActiveView(view);
    setMobileNavOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Persist workspace changes per isolated session
  useEffect(() => {
    if (activeSessionId && workspace.sessionId === activeSessionId) {
      saveWorkspace(workspace);
    }
  }, [workspace, activeSessionId]);

  // Deterministic scheduler loop (500ms tick)
  useEffect(() => {
    if (!activeSessionId) return;
    const interval = window.setInterval(() => {
      const ts = Date.now();
      setNow(ts);
      setWorkspace((prev) => stepSchedulerTick(prev, ts));
    }, 500);
    return () => window.clearInterval(interval);
  }, [activeSessionId]);

  const handleUpdateDevice = useCallback((patch: Partial<DeviceTelemetryState>) => {
    setWorkspace((prev) => {
      const updated = {
        ...prev,
        device: { ...prev.device, ...patch },
      };
      return stepSchedulerTick(updated, Date.now());
    });
  }, []);

  const capabilities = useDeviceTelemetrySync(
    workspace.device.useRealBrowserTelemetry,
    handleUpdateDevice
  );

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0],
    [sessions, activeSessionId]
  );

  const handleSwitchSession = useCallback((sessionId: string) => {
    saveActiveSessionId(sessionId);
    setActiveSessionId(sessionId);
    setWorkspace(loadWorkspace(sessionId));
    setInspectorState({ isOpen: false, mode: 'create', taskId: null });
    showToast('Switched isolated session workspace');
  }, [showToast]);

  const handleCreateSession = useCallback(
    (profile: Omit<SessionProfile, 'id' | 'createdAt'>) => {
      const newSession: SessionProfile = {
        ...profile,
        id: `node-${Date.now().toString(36)}`,
        createdAt: Date.now(),
      };
      const updatedSessions = [...sessions, newSession];
      setSessions(updatedSessions);
      saveSessions(updatedSessions);
      const seeded = createSeedWorkspace(newSession.id);
      saveWorkspace(seeded);
      saveActiveSessionId(newSession.id);
      setActiveSessionId(newSession.id);
      setWorkspace(seeded);
      showToast(`Created session ${newSession.nodeLabel}`);
    },
    [sessions, showToast]
  );

  const handleSignOut = useCallback(() => {
    setSessionDrawerOpen(false);
    saveActiveSessionId(null);
    setActiveSessionId(null);
  }, []);

  // Task & App mutations
  const handleRunNow = useCallback(
    (taskId: string, forceBypass = false, triggerSource?: 'manual' | 'event' | 'forced') => {
      setWorkspace((prev) => {
        const result = triggerTaskNow(
          prev,
          taskId,
          {
            forceBypassConstraints: forceBypass,
            triggerSource: triggerSource ?? (forceBypass ? 'forced' : 'manual'),
          },
          Date.now()
        );
        showToast(result.message);
        return result.nextState;
      });
    },
    [showToast]
  );

  const handleTogglePauseTask = useCallback((taskId: string) => {
    setWorkspace((prev) => {
      const tasks = prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextPaused = !t.paused;
        return {
          ...t,
          paused: nextPaused,
          status: nextPaused ? ('paused' as const) : ('ready' as const),
          assignedSlot: nextPaused ? null : t.assignedSlot,
          startedAt: nextPaused ? null : t.startedAt,
          progressPct: nextPaused ? 0 : t.progressPct,
          deferredReason: nextPaused ? 'Paused by operator' : null,
        };
      });
      return stepSchedulerTick({ ...prev, tasks }, Date.now());
    });
  }, []);

  const handleToggleEnableTask = useCallback((taskId: string) => {
    setWorkspace((prev) => {
      const tasks = prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextEnabled = !t.enabled;
        return {
          ...t,
          enabled: nextEnabled,
          status: nextEnabled ? ('ready' as const) : ('paused' as const),
          assignedSlot: nextEnabled ? t.assignedSlot : null,
          startedAt: nextEnabled ? t.startedAt : null,
          progressPct: nextEnabled ? t.progressPct : 0,
          deferredReason: nextEnabled ? null : 'Disabled by operator',
        };
      });
      return stepSchedulerTick({ ...prev, tasks }, Date.now());
    });
  }, []);

  const handleCloneTask = useCallback(
    (taskId: string) => {
      setWorkspace((prev) => {
        const src = prev.tasks.find((t) => t.id === taskId);
        if (!src) return prev;
        const ts = Date.now();
        const cloned: BackgroundTask = {
          ...src,
          id: `task-${ts.toString(36)}`,
          name: `${src.name} (Clone)`,
          status: 'ready',
          retryCount: 0,
          progressPct: 0,
          assignedSlot: null,
          startedAt: null,
          enqueuedAt: ts,
          nextRunAt: ts + 5000,
          deferredReason: null,
        };
        showToast(`Cloned "${src.name}"`);
        return { ...prev, tasks: [cloned, ...prev.tasks] };
      });
    },
    [showToast]
  );

  const handleDeleteTask = useCallback(
    (taskId: string) => {
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
      showToast('Removed background task');
    },
    [showToast]
  );

  const handleSaveTask = useCallback(
    (
      data: Omit<
        BackgroundTask,
        | 'id'
        | 'status'
        | 'deferredReason'
        | 'retryCount'
        | 'nextRunAt'
        | 'lastRunAt'
        | 'enqueuedAt'
        | 'agingBoost'
        | 'effectiveScore'
        | 'progressPct'
        | 'assignedSlot'
        | 'startedAt'
      >,
      existingId?: string
    ) => {
      const ts = Date.now();
      setWorkspace((prev) => {
        if (existingId) {
          const tasks = prev.tasks.map((t) =>
            t.id === existingId
              ? {
                  ...t,
                  ...data,
                  effectiveScore: PRIORITY_BASE_WEIGHTS[data.priority] + t.agingBoost,
                }
              : t
          );
          showToast(`Updated "${data.name}"`);
          return stepSchedulerTick({ ...prev, tasks }, ts);
        }
        const created: BackgroundTask = {
          ...data,
          id: `task-${ts.toString(36)}`,
          status: data.enabled && !data.paused ? 'ready' : 'paused',
          deferredReason: null,
          retryCount: 0,
          nextRunAt: ts + 3000,
          lastRunAt: null,
          enqueuedAt: ts,
          agingBoost: 0,
          effectiveScore: PRIORITY_BASE_WEIGHTS[data.priority],
          progressPct: 0,
          assignedSlot: null,
          startedAt: null,
        };
        showToast(`Registered "${data.name}"`);
        return stepSchedulerTick({ ...prev, tasks: [created, ...prev.tasks] }, ts);
      });
    },
    [showToast]
  );

  const handleToggleAppState = useCallback((appId: string) => {
    setWorkspace((prev) => {
      const apps = prev.apps.map((a) =>
        a.id === appId
          ? { ...a, state: a.state === 'active' ? ('paused' as const) : ('active' as const) }
          : a
      );
      return stepSchedulerTick({ ...prev, apps }, Date.now());
    });
  }, []);

  const handleUpdateAppConcurrency = useCallback((appId: string, cap: number) => {
    setWorkspace((prev) => {
      const apps = prev.apps.map((a) => (a.id === appId ? { ...a, concurrencyCap: cap } : a));
      return stepSchedulerTick({ ...prev, apps }, Date.now());
    });
  }, []);

  const handleCreateApp = useCallback(
    (appData: Omit<TargetApp, 'id' | 'createdAt'>) => {
      const created: TargetApp = {
        ...appData,
        id: `app-${Date.now().toString(36)}`,
        createdAt: Date.now(),
      };
      setWorkspace((prev) => ({
        ...prev,
        apps: [...prev.apps, created],
      }));
      showToast(`Registered module "${created.name}"`);
    },
    [showToast]
  );

  const handleExportJson = useCallback(
    (filename: string, payload: unknown) => {
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Exported ${filename}`);
    },
    [showToast]
  );

  const handleImportWorkspace = useCallback(
    (rawJson: string): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(rawJson) as Partial<WorkspaceState>;
        if (!Array.isArray(parsed.apps) || !Array.isArray(parsed.tasks) || !parsed.device) {
          return {
            ok: false,
            message: 'Invalid workspace schema: expected apps, tasks, and device policy.',
          };
        }
        const imported: WorkspaceState = {
          version: 1,
          sessionId: workspace.sessionId,
          apps: parsed.apps,
          tasks: parsed.tasks,
          logs: Array.isArray(parsed.logs) ? parsed.logs : [],
          device: parsed.device,
          lastTickAt: Date.now(),
        };
        setWorkspace(imported);
        showToast('Imported workspace configuration');
        return { ok: true, message: 'Workspace configuration imported successfully.' };
      } catch {
        return { ok: false, message: 'Failed to parse JSON file.' };
      }
    },
    [workspace.sessionId, showToast]
  );

  const handleImportTasks = useCallback(
    (rawJson: string) => {
      try {
        const parsed = JSON.parse(rawJson) as BackgroundTask[] | { tasks?: BackgroundTask[] };
        const incoming = Array.isArray(parsed) ? parsed : parsed.tasks;
        if (!Array.isArray(incoming) || incoming.length === 0) {
          showToast('Invalid task definitions JSON: expected non-empty task array');
          return;
        }
        const ts = Date.now();
        setWorkspace((prev) => {
          const validAppIds = new Set(prev.apps.map((a) => a.id));
          const fallbackAppId = prev.apps[0]?.id ?? 'app-mediavault';
          const existingIds = new Set(prev.tasks.map((t) => t.id));
          const normalized = incoming.map((t, idx) => {
            const safeId = existingIds.has(t.id) ? `${t.id}-imp-${ts + idx}` : t.id || `task-imp-${ts + idx}`;
            return {
              ...t,
              id: safeId,
              appId: validAppIds.has(t.appId) ? t.appId : fallbackAppId,
              status: 'ready' as const,
              progressPct: 0,
              assignedSlot: null,
              startedAt: null,
              enqueuedAt: ts,
              nextRunAt: ts + 3000,
            };
          });
          return stepSchedulerTick({ ...prev, tasks: [...normalized, ...prev.tasks] }, ts);
        });
        showToast(`Imported ${incoming.length} task definitions`);
      } catch {
        showToast('Failed to parse task definitions JSON');
      }
    },
    [showToast]
  );

  const handleResetSampleData = useCallback(() => {
    if (!activeSessionId) return;
    const fresh = createSeedWorkspace(activeSessionId, Date.now());
    setWorkspace(fresh);
    saveWorkspace(fresh);
    showToast('Restored sample background task dataset');
  }, [activeSessionId, showToast]);

  if (!activeSessionId) {
    return (
      <SignInScreen
        sessions={sessions}
        onSelectSession={handleSwitchSession}
        onCreateSession={handleCreateSession}
      />
    );
  }

  const inspectedTask =
    inspectorState.taskId
      ? workspace.tasks.find((t) => t.id === inspectorState.taskId) ?? null
      : null;

  const activeViewLabel = NAV_ITEMS.find((i) => i.id === activeView)?.label ?? 'Worker Queue';

  return (
    <div className="auraflow-backdrop min-h-screen flex flex-col lg:flex-row text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-indigo-950/[0.08] bg-white/55 backdrop-blur-xl">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-indigo-950/[0.06]">
          <BrandMark className="w-8 h-8 shrink-0 shadow-xs" />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            AuraFlow
          </span>
        </div>

        <nav aria-label="Primary sections" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-indigo-950/[0.06] space-y-3">
          <button
            type="button"
            onClick={() => setSessionDrawerOpen(true)}
            className="w-full rounded-xl border border-indigo-200/60 bg-white/75 px-3.5 py-2.5 text-left hover:bg-white transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-slate-900 truncate">
              {activeSession.nodeLabel}
            </div>
            <div className="text-[11px] text-slate-500 truncate mt-0.5">
              {activeSession.operatorName} · {activeSession.environment}
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 safe-top bg-white/70 backdrop-blur-xl border-b border-indigo-950/[0.07] px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Mobile menu + Brand Mark / Section Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-700 hover:bg-indigo-50 cursor-pointer shrink-0"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2.5 text-sm font-medium whitespace-nowrap min-w-0">
              <BrandMark className="w-7 h-7 lg:hidden shrink-0" />
              <span className="lg:hidden font-bold tracking-tight text-slate-900">AuraFlow</span>
              <span className="lg:hidden text-slate-300">/</span>
              <span className="text-slate-900 font-semibold truncate">{activeViewLabel}</span>
            </div>
          </div>

          {/* Zone 2: Tablet Quick View Links */}
          <nav
            aria-label="Top view links"
            className="hidden md:flex lg:hidden items-center gap-6 text-xs font-medium text-slate-600"
          >
            {NAV_ITEMS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeView === id
                    ? 'text-indigo-700 font-semibold'
                    : 'hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Operator Session + Primary Action */}
          <div className="flex items-center gap-3 sm:gap-3.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setSessionDrawerOpen(true)}
              title="Switch operator session"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/85 border border-indigo-200/70 text-slate-700 hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden sm:inline">{activeSession.operatorName}</span>
            </button>
            <button
              type="button"
              onClick={() => setInspectorState({ isOpen: true, mode: 'create', taskId: null })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Task</span>
            </button>
          </div>
        </header>

        {/* Mobile Drawer Navigation */}
        {mobileNavOpen && (
          <div className="lg:hidden border-b border-indigo-950/[0.08] bg-white/90 backdrop-blur-xl px-4 py-3 space-y-1">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNavigate(id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                    active ? 'bg-indigo-600 text-white' : 'text-slate-700 hover:bg-indigo-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-[1440px] w-full mx-auto safe-bottom">
          {/* Live Device & Policy Simulator Bar */}
          <TelemetryBar
            device={workspace.device}
            capabilities={capabilities}
            onUpdateDevice={handleUpdateDevice}
          />

          {activeView === 'overview' && (
            <OverviewView
              apps={workspace.apps}
              tasks={workspace.tasks}
              logs={workspace.logs}
              device={workspace.device}
              now={now}
              onRunNow={handleRunNow}
              onTogglePause={handleTogglePauseTask}
              onInspectTask={(taskId) =>
                setInspectorState({ isOpen: true, mode: 'edit', taskId })
              }
              onNavigateLogs={() => handleNavigate('logs')}
              onNavigateRegistry={() => handleNavigate('registry')}
            />
          )}

          {activeView === 'registry' && (
            <RegistryView
              apps={workspace.apps}
              tasks={workspace.tasks}
              device={workspace.device}
              onCreateTask={() =>
                setInspectorState({ isOpen: true, mode: 'create', taskId: null })
              }
              onInspectTask={(taskId) =>
                setInspectorState({ isOpen: true, mode: 'edit', taskId })
              }
              onCloneTask={handleCloneTask}
              onDeleteTask={handleDeleteTask}
              onRunNow={(taskId) => handleRunNow(taskId, false)}
              onTogglePauseTask={handleTogglePauseTask}
              onToggleEnableTask={handleToggleEnableTask}
              onToggleAppState={handleToggleAppState}
              onUpdateAppConcurrency={handleUpdateAppConcurrency}
              onCreateApp={handleCreateApp}
              onExportTasks={() =>
                handleExportJson(`auraflow-tasks-${workspace.sessionId}.json`, workspace.tasks)
              }
              onImportTasks={handleImportTasks}
              onTriggerEvent={(taskId) => handleRunNow(taskId, false, 'event')}
            />
          )}

          {activeView === 'logs' && (
            <LogsView
              logs={workspace.logs}
              apps={workspace.apps}
              onInspectTask={(taskId) =>
                setInspectorState({ isOpen: true, mode: 'edit', taskId })
              }
              onClearLogs={() => {
                setWorkspace((prev) => ({ ...prev, logs: [] }));
                showToast('Cleared execution log history');
              }}
              onExportLogs={() =>
                handleExportJson(`auraflow-logs-${workspace.sessionId}.json`, workspace.logs)
              }
            />
          )}

          {activeView === 'policy' && (
            <PolicyView
              workspace={workspace}
              capabilities={capabilities}
              onUpdateDevice={handleUpdateDevice}
              onExportWorkspace={() =>
                handleExportJson(`auraflow-workspace-${workspace.sessionId}.json`, workspace)
              }
              onImportWorkspace={handleImportWorkspace}
              onResetSampleData={handleResetSampleData}
            />
          )}
        </main>
      </div>

      {/* Slide-Over Task & Run Inspector */}
      <TaskInspectorDrawer
        isOpen={inspectorState.isOpen}
        mode={inspectorState.mode}
        task={inspectedTask}
        apps={workspace.apps}
        logs={workspace.logs}
        onClose={() => setInspectorState({ isOpen: false, mode: 'create', taskId: null })}
        onSaveTask={handleSaveTask}
        onRunNow={handleRunNow}
      />

      {/* Slide-Over Account & Session Drawer */}
      <SessionDrawer
        isOpen={sessionDrawerOpen}
        sessions={sessions}
        activeSession={activeSession}
        onClose={() => setSessionDrawerOpen(false)}
        onSwitchSession={handleSwitchSession}
        onCreateSession={handleCreateSession}
        onExportState={() =>
          handleExportJson(`auraflow-state-${workspace.sessionId}.json`, workspace)
        }
        onResetDemoData={() => {
          handleResetSampleData();
          setSessionDrawerOpen(false);
        }}
        onSignOut={handleSignOut}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 glass-surface-elevated rounded-xl px-4 py-2.5 text-xs font-medium text-slate-900 border border-indigo-200/80"
        >
          {toastMessage}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
