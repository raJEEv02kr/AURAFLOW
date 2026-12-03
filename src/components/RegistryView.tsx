import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Layers,
  Pause,
  Play,
  Plus,
  Power,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  AppCategory,
  BackgroundTask,
  DeviceTelemetryState,
  PriorityTier,
  TargetApp,
  TaskType,
} from '../types/scheduler';
import { ConstraintChips } from './ConstraintChips';
import { PriorityLabel, StatusLabel } from './StatusBadge';

interface RegistryViewProps {
  apps: TargetApp[];
  tasks: BackgroundTask[];
  device: DeviceTelemetryState;
  onCreateTask: () => void;
  onInspectTask: (taskId: string) => void;
  onCloneTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onRunNow: (taskId: string) => void;
  onTogglePauseTask: (taskId: string) => void;
  onToggleEnableTask: (taskId: string) => void;
  onToggleAppState: (appId: string) => void;
  onUpdateAppConcurrency: (appId: string, cap: number) => void;
  onCreateApp: (app: Omit<TargetApp, 'id' | 'createdAt'>) => void;
  onExportTasks: () => void;
  onImportTasks: (rawJson: string) => void;
  onTriggerEvent: (taskId: string) => void;
}

const APP_CATEGORIES: AppCategory[] = [
  'Storage & Cache',
  'Telemetry & Logs',
  'Search & Indexing',
  'Network Sync',
  'Session & Auth',
];

export const RegistryView: React.FC<RegistryViewProps> = ({
  apps,
  tasks,
  device,
  onCreateTask,
  onInspectTask,
  onCloneTask,
  onDeleteTask,
  onRunNow,
  onTogglePauseTask,
  onToggleEnableTask,
  onToggleAppState,
  onUpdateAppConcurrency,
  onCreateApp,
  onExportTasks,
  onImportTasks,
  onTriggerEvent,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityTier | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<TaskType | 'all'>('all');
  const [showNewAppForm, setShowNewAppForm] = useState(false);

  const [newAppName, setNewAppName] = useState('');
  const [newAppBundle, setNewAppBundle] = useState('');
  const [newAppCategory, setNewAppCategory] = useState<AppCategory>('Network Sync');
  const [newAppCap, setNewAppCap] = useState(2);
  const [newAppOwner, setNewAppOwner] = useState('worker-service');

  const appMap = useMemo(() => new Map(apps.map((a) => [a.id, a])), [apps]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (selectedAppId !== 'all' && t.appId !== selectedAppId) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (typeFilter !== 'all' && t.taskType !== typeFilter) return false;
      if (!q) return true;
      const app = appMap.get(t.appId);
      return (
        t.name.toLowerCase().includes(q) ||
        t.commandSpec.toLowerCase().includes(q) ||
        (app?.name.toLowerCase().includes(q) ?? false) ||
        (app?.bundleId.toLowerCase().includes(q) ?? false)
      );
    });
  }, [tasks, selectedAppId, priorityFilter, typeFilter, searchQuery, appMap]);

  const handleCreateAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAppName.trim() || !newAppBundle.trim()) return;
    onCreateApp({
      name: newAppName.trim(),
      bundleId: newAppBundle.trim(),
      category: newAppCategory,
      concurrencyCap: newAppCap,
      state: 'active',
      ownerService: newAppOwner.trim() || 'background-daemon',
    });
    setNewAppName('');
    setNewAppBundle('');
    setNewAppCap(2);
    setShowNewAppForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Target Applications / Modules Registry */}
      <div className="glass-surface rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-indigo-950/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Target Applications & Modules</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Each background task is scoped to a registered host module with independent concurrency caps
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewAppForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/80 border border-indigo-200/70 text-slate-700 hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showNewAppForm ? 'Cancel' : 'Register App Module'}</span>
          </button>
        </div>

        {showNewAppForm && (
          <form
            onSubmit={handleCreateAppSubmit}
            className="px-5 py-4 bg-indigo-50/40 border-b border-indigo-950/[0.06] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">App Name</label>
              <input
                type="text"
                required
                placeholder="e.g. AuthVault Daemon"
                value={newAppName}
                onChange={(e) => setNewAppName(e.target.value)}
                className="w-full rounded-lg border border-indigo-200/70 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bundle / Package ID</label>
              <input
                type="text"
                required
                placeholder="com.auraflow.authvault"
                value={newAppBundle}
                onChange={(e) => setNewAppBundle(e.target.value)}
                className="w-full rounded-lg border border-indigo-200/70 bg-white px-3 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={newAppCategory}
                onChange={(e) => setNewAppCategory(e.target.value as AppCategory)}
                className="w-full rounded-lg border border-indigo-200/70 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                {APP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Owner Service & Cap
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newAppOwner}
                  onChange={(e) => setNewAppOwner(e.target.value)}
                  className="w-full rounded-lg border border-indigo-200/70 bg-white px-2.5 py-1.5 text-sm font-mono text-slate-900"
                />
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={newAppCap}
                  onChange={(e) => setNewAppCap(Math.max(1, Math.min(6, Number(e.target.value))))}
                  className="w-16 rounded-lg border border-indigo-200/70 bg-white px-2 py-1.5 text-sm font-mono text-slate-900 tabular-nums"
                />
              </div>
            </div>
            <div>
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                Save Module
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-indigo-950/[0.06] text-[11px] font-medium text-slate-500">
                <th className="py-2.5 pl-5 pr-3">Application / Bundle</th>
                <th className="py-2.5 px-3">Runtime Category</th>
                <th className="py-2.5 px-3">Registered Tasks</th>
                <th className="py-2.5 px-3">Concurrency Cap</th>
                <th className="py-2.5 px-3">Module State</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-950/[0.05] text-sm">
              {apps.map((app) => {
                const appTasks = tasks.filter((t) => t.appId === app.id);
                const runningCount = appTasks.filter((t) => t.status === 'running').length;
                return (
                  <tr key={app.id} className="hover:bg-indigo-950/[0.02]">
                    <td className="py-3 pl-5 pr-3">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedAppId((prev) => (prev === app.id ? 'all' : app.id))
                        }
                        className="font-medium text-slate-900 hover:text-indigo-700 text-left cursor-pointer"
                      >
                        {app.name}
                      </button>
                      <div className="font-mono text-[11px] text-slate-500">{app.bundleId}</div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      {app.category} · <span className="font-mono">{app.ownerService}</span>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-700 tabular-nums">
                      {appTasks.length} tasks ({runningCount} active)
                    </td>
                    <td className="py-3 px-3">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateAppConcurrency(app.id, Math.max(1, app.concurrencyCap - 1))
                          }
                          className="w-6 h-6 rounded border border-indigo-200/70 text-xs text-slate-700 hover:bg-indigo-50 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-mono text-xs font-semibold text-slate-900 w-6 text-center tabular-nums">
                          {app.concurrencyCap}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateAppConcurrency(app.id, Math.min(6, app.concurrencyCap + 1))
                          }
                          className="w-6 h-6 rounded border border-indigo-200/70 text-xs text-slate-700 hover:bg-indigo-50 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <StatusLabel status={app.state === 'active' ? 'ready' : 'paused'} />
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleAppState(app.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                          app.state === 'active'
                            ? 'bg-white border-indigo-200/70 text-slate-700 hover:bg-slate-50'
                            : 'bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                      >
                        {app.state === 'active' ? (
                          <>
                            <Pause className="w-3 h-3" />
                            <span>Pause App</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            <span>Resume App</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Background Tasks Registry */}
      <div className="glass-surface rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-indigo-950/[0.06] flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Background Task Specifications
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing {filteredTasks.length} of {tasks.length} registered tasks
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search task, command, bundle..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-indigo-200/70 bg-white/80 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 w-56"
              />
            </div>

            <select
              value={selectedAppId}
              onChange={(e) => setSelectedAppId(e.target.value)}
              aria-label="Filter by target app"
              className="rounded-lg border border-indigo-200/70 bg-white/80 px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="all">All Target Apps</option>
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as PriorityTier | 'all')}
              aria-label="Filter by priority"
              className="rounded-lg border border-indigo-200/70 bg-white/80 px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="all">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TaskType | 'all')}
              aria-label="Filter by task type"
              className="rounded-lg border border-indigo-200/70 bg-white/80 px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="all">All Task Types</option>
              <option value="periodic">Periodic</option>
              <option value="one-shot-delayed">One-Shot Delayed</option>
              <option value="event-triggered">Event-Triggered</option>
              <option value="retry-queue">Retry-Queue</option>
            </select>

            <button
              type="button"
              onClick={onExportTasks}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/80 border border-indigo-200/70 text-slate-700 hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Tasks</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/80 border border-indigo-200/70 text-slate-700 hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Tasks</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => onImportTasks(String(reader.result ?? ''));
                reader.readAsText(file);
                e.target.value = '';
              }}
              className="hidden"
            />

            <button
              type="button"
              onClick={onCreateTask}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Task</span>
            </button>
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center">
            <Layers className="w-7 h-7 text-slate-400 mx-auto" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              No background tasks match the current filters
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Clear active filters or register a new application worker task.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedAppId('all');
                  setPriorityFilter('all');
                  setTypeFilter('all');
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-indigo-200 text-slate-700 hover:bg-white cursor-pointer"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={onCreateTask}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                Create Background Task
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-indigo-950/[0.06] text-[11px] font-medium text-slate-500">
                  <th className="py-2.5 pl-5 pr-3">Task & Command Spec</th>
                  <th className="py-2.5 px-3">Target App</th>
                  <th className="py-2.5 px-3">Type / Cadence</th>
                  <th className="py-2.5 px-3">Constraints</th>
                  <th className="py-2.5 px-3">Priority / Status</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-950/[0.05] text-sm">
                {filteredTasks.map((task) => {
                  const app = appMap.get(task.appId);
                  return (
                    <tr key={task.id} className="hover:bg-indigo-950/[0.02]">
                      <td className="py-3 pl-5 pr-3 align-top max-w-[280px]">
                        <button
                          type="button"
                          onClick={() => onInspectTask(task.id)}
                          className="font-medium text-slate-900 hover:text-indigo-700 text-left cursor-pointer"
                        >
                          {task.name}
                        </button>
                        <div className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                          {task.commandSpec}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="text-xs font-medium text-slate-800">
                          {app?.name ?? 'Unknown'}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {app?.bundleId}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-xs text-slate-600 whitespace-nowrap">
                        <div>{task.taskType}</div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {task.intervalSeconds}s · {task.maxRetries} retries ({task.backoffStrategy})
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-xs text-slate-600">
                        <ConstraintChips task={task} device={device} />
                      </td>
                      <td className="py-3 px-3 align-top">
                        <PriorityLabel priority={task.priority} score={task.effectiveScore} />
                        <div className="mt-1">
                          <StatusLabel status={task.status} />
                        </div>
                      </td>
                      <td className="py-3 pl-3 pr-5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {task.taskType === 'event-triggered' && (
                            <button
                              type="button"
                              onClick={() => onTriggerEvent(task.id)}
                              title="Emit trigger event"
                              className="p-1.5 rounded-md text-violet-700 hover:bg-violet-50 transition-colors cursor-pointer"
                            >
                              <Zap className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRunNow(task.id)}
                            title="Run Now"
                            className="p-1.5 rounded-md text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onTogglePauseTask(task.id)}
                            title={task.paused ? 'Resume' : 'Pause'}
                            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Pause className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleEnableTask(task.id)}
                            title={task.enabled ? 'Disable task' : 'Enable task'}
                            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                              task.enabled
                                ? 'text-emerald-700 hover:bg-emerald-50'
                                : 'text-slate-400 hover:bg-slate-100'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onCloneTask(task.id)}
                            title="Clone task"
                            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onInspectTask(task.id)}
                            title="Inspect / Edit"
                            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            title="Delete task"
                            className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
