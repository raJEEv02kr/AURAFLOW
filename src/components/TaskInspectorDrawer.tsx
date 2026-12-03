import React, { useEffect, useState } from 'react';
import { Copy, Download, Play, ShieldAlert, X } from 'lucide-react';
import {
  BackoffStrategy,
  BackgroundTask,
  ExecutionLogEntry,
  ExecutionWindow,
  NetworkConstraint,
  PriorityTier,
  TargetApp,
  TaskType,
} from '../types/scheduler';
import { StatusLabel } from './StatusBadge';

interface TaskInspectorDrawerProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  task: BackgroundTask | null;
  apps: TargetApp[];
  logs: ExecutionLogEntry[];
  onClose: () => void;
  onSaveTask: (taskData: Omit<BackgroundTask, 'id' | 'status' | 'deferredReason' | 'retryCount' | 'nextRunAt' | 'lastRunAt' | 'enqueuedAt' | 'agingBoost' | 'effectiveScore' | 'progressPct' | 'assignedSlot' | 'startedAt'>, existingId?: string) => void;
  onRunNow: (taskId: string, forceBypass?: boolean) => void;
}

export const TaskInspectorDrawer: React.FC<TaskInspectorDrawerProps> = ({
  isOpen,
  mode,
  task,
  apps,
  logs,
  onClose,
  onSaveTask,
  onRunNow,
}) => {
  const [activeTab, setActiveTab] = useState<'config' | 'history' | 'json'>('config');
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState('');
  const [appId, setAppId] = useState(apps[0]?.id ?? '');
  const [taskType, setTaskType] = useState<TaskType>('periodic');
  const [priority, setPriority] = useState<PriorityTier>('normal');
  const [intervalSeconds, setIntervalSeconds] = useState(45);
  const [executionWindow, setExecutionWindow] = useState<ExecutionWindow>('anytime');
  const [cooldownSeconds, setCooldownSeconds] = useState(10);
  const [commandSpec, setCommandSpec] = useState('worker:job.execute --mode=standard');
  const [payloadJson, setPayloadJson] = useState('{\n  "batchSize": 100\n}');
  const [maxRetries, setMaxRetries] = useState(3);
  const [backoffStrategy, setBackoffStrategy] = useState<BackoffStrategy>('exponential');
  const [baseBackoffSeconds, setBaseBackoffSeconds] = useState(8);
  const [estimatedDurationMs, setEstimatedDurationMs] = useState(3200);
  const [simulateFailureRate, setSimulateFailureRate] = useState(0.05);
  const [network, setNetwork] = useState<NetworkConstraint>('any');
  const [chargingOnly, setChargingOnly] = useState(false);
  const [minBatteryPct, setMinBatteryPct] = useState(15);
  const [allowInPowerSaver, setAllowInPowerSaver] = useState(true);
  const [cpuWeight, setCpuWeight] = useState(1);
  const [enabled, setEnabled] = useState(true);
  const [paused, setPaused] = useState(false);
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('config');
    setJsonError(null);
    if (mode === 'edit' && task) {
      setName(task.name);
      setAppId(task.appId);
      setTaskType(task.taskType);
      setPriority(task.priority);
      setIntervalSeconds(task.intervalSeconds);
      setExecutionWindow(task.executionWindow);
      setCooldownSeconds(task.cooldownSeconds);
      setCommandSpec(task.commandSpec);
      setPayloadJson(task.payloadJson);
      setMaxRetries(task.maxRetries);
      setBackoffStrategy(task.backoffStrategy);
      setBaseBackoffSeconds(task.baseBackoffSeconds);
      setEstimatedDurationMs(task.estimatedDurationMs);
      setSimulateFailureRate(task.simulateFailureRate);
      setNetwork(task.constraints.network);
      setChargingOnly(task.constraints.chargingOnly);
      setMinBatteryPct(task.constraints.minBatteryPct);
      setAllowInPowerSaver(task.constraints.allowInPowerSaver);
      setCpuWeight(task.constraints.cpuWeight);
      setEnabled(task.enabled);
      setPaused(task.paused);
    } else {
      setName('');
      setAppId(apps[0]?.id ?? '');
      setTaskType('periodic');
      setPriority('normal');
      setIntervalSeconds(45);
      setExecutionWindow('anytime');
      setCooldownSeconds(10);
      setCommandSpec('worker:cache.sync --incremental');
      setPayloadJson(JSON.stringify({ mode: 'incremental', maxEntries: 256 }, null, 2));
      setMaxRetries(3);
      setBackoffStrategy('exponential');
      setBaseBackoffSeconds(8);
      setEstimatedDurationMs(3000);
      setSimulateFailureRate(0.05);
      setNetwork('any');
      setChargingOnly(false);
      setMinBatteryPct(15);
      setAllowInPowerSaver(true);
      setCpuWeight(1);
      setEnabled(true);
      setPaused(false);
    }
  }, [isOpen, mode, task, apps]);

  if (!isOpen) return null;

  const taskLogs = task ? logs.filter((l) => l.taskId === task.id) : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      JSON.parse(payloadJson);
      setJsonError(null);
    } catch {
      setJsonError('Payload must be valid JSON.');
      return;
    }

    onSaveTask(
      {
        appId,
        name: name.trim(),
        taskType,
        priority,
        intervalSeconds: Math.max(5, Number(intervalSeconds)),
        executionWindow,
        cooldownSeconds: Math.max(0, Number(cooldownSeconds)),
        commandSpec: commandSpec.trim(),
        payloadJson,
        maxRetries: Math.max(0, Number(maxRetries)),
        backoffStrategy,
        baseBackoffSeconds: Math.max(2, Number(baseBackoffSeconds)),
        estimatedDurationMs: Math.max(800, Number(estimatedDurationMs)),
        constraints: {
          network,
          chargingOnly,
          minBatteryPct: Math.max(0, Math.min(100, Number(minBatteryPct))),
          allowInPowerSaver,
          cpuWeight,
        },
        enabled,
        paused,
        simulateFailureRate,
      },
      mode === 'edit' && task ? task.id : undefined
    );
    onClose();
  };

  const handleCopyJson = () => {
    const content = JSON.stringify(task ?? { name, appId, commandSpec, payloadJson }, null, 2);
    navigator.clipboard?.writeText(content).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-xs">
      <div className="glass-surface-elevated w-full max-w-2xl h-full flex flex-col overflow-hidden safe-top safe-bottom">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-indigo-950/[0.08] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 truncate">
              {mode === 'create' ? 'Register Background Task' : task?.name ?? 'Task Inspector'}
            </h2>
            {mode === 'edit' && task && (
              <div className="mt-1 flex items-center gap-2.5 text-xs text-slate-500">
                <StatusLabel status={task.status} />
                {task.deferredReason && (
                  <span className="truncate text-amber-700">· {task.deferredReason}</span>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        {mode === 'edit' && task && (
          <div className="px-6 py-2.5 border-b border-indigo-950/[0.06] flex items-center justify-between gap-3 bg-indigo-950/[0.02]">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-indigo-950/[0.05]">
              {(['config', 'history', 'json'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === tab
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'config'
                    ? 'Configuration'
                    : tab === 'history'
                      ? `Run History (${taskLogs.length})`
                      : 'JSON Spec'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRunNow(task.id, false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Play className="w-3 h-3" />
                <span>Run Now</span>
              </button>
              <button
                type="button"
                onClick={() => onRunNow(task.id, true)}
                title="Dispatch immediately bypassing window/battery/network constraints"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 cursor-pointer"
              >
                <ShieldAlert className="w-3 h-3" />
                <span>Force Run</span>
              </button>
            </div>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'config' && (
            <form id="task-config-form" onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Task Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Cache Compaction & Eviction"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target App / Module
                  </label>
                  <select
                    value={appId}
                    onChange={(e) => setAppId(e.target.value)}
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {apps.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.bundleId})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Task Type
                  </label>
                  <select
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value as TaskType)}
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="periodic">Periodic</option>
                    <option value="one-shot-delayed">One-Shot Delayed</option>
                    <option value="event-triggered">Event-Triggered</option>
                    <option value="retry-queue">Retry-Queue</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Priority Tier
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PriorityTier)}
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="critical">Critical (Base 100)</option>
                    <option value="high">High (Base 70)</option>
                    <option value="normal">Normal (Base 40)</option>
                    <option value="low">Low (Base 15)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Interval / Delay (seconds)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={86400}
                    value={intervalSeconds}
                    onChange={(e) => setIntervalSeconds(Number(e.target.value))}
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Execution Window
                  </label>
                  <select
                    value={executionWindow}
                    onChange={(e) => setExecutionWindow(e.target.value as ExecutionWindow)}
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="anytime">Anytime</option>
                    <option value="maintenance-window">Maintenance Window Only</option>
                    <option value="off-peak">Off-Peak Preferred</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cooldown (seconds)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={3600}
                    value={cooldownSeconds}
                    onChange={(e) => setCooldownSeconds(Number(e.target.value))}
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Worker Command Spec
                  </label>
                  <input
                    type="text"
                    required
                    value={commandSpec}
                    onChange={(e) => setCommandSpec(e.target.value)}
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    JSON Payload Config
                  </label>
                  <textarea
                    rows={4}
                    value={payloadJson}
                    onChange={(e) => setPayloadJson(e.target.value)}
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-xs font-mono text-slate-900"
                  />
                  {jsonError && <div className="text-xs text-rose-600 mt-1">{jsonError}</div>}
                </div>
              </div>

              <div className="pt-4 border-t border-indigo-950/[0.08]">
                <h3 className="text-xs font-semibold text-slate-900 mb-3">
                  Retry & Backoff Policy
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Max Retries
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={maxRetries}
                      onChange={(e) => setMaxRetries(Number(e.target.value))}
                      className="w-full rounded-lg border border-indigo-200/80 bg-white px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Backoff Strategy
                    </label>
                    <select
                      value={backoffStrategy}
                      onChange={(e) => setBackoffStrategy(e.target.value as BackoffStrategy)}
                      className="w-full rounded-lg border border-indigo-200/80 bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="exponential">Exponential</option>
                      <option value="linear">Linear</option>
                      <option value="fixed">Fixed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Base Backoff (s)
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={300}
                      value={baseBackoffSeconds}
                      onChange={(e) => setBaseBackoffSeconds(Number(e.target.value))}
                      className="w-full rounded-lg border border-indigo-200/80 bg-white px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Est. Runtime (ms)
                    </label>
                    <input
                      type="number"
                      min={800}
                      max={20000}
                      step={200}
                      value={estimatedDurationMs}
                      onChange={(e) => setEstimatedDurationMs(Number(e.target.value))}
                      className="w-full rounded-lg border border-indigo-200/80 bg-white px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Simulated Fault Rate (for testing retries & backoff)
                  </label>
                  <select
                    value={simulateFailureRate}
                    onChange={(e) => setSimulateFailureRate(Number(e.target.value))}
                    className="w-full sm:w-64 rounded-lg border border-indigo-200/80 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value={0}>0% — Nominal execution</option>
                    <option value={0.05}>5% — Rare transient fault</option>
                    <option value={0.25}>25% — Intermittent upstream error</option>
                    <option value={0.5}>50% — Degraded downstream</option>
                    <option value={1}>100% — Force retry / failure test</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-indigo-950/[0.08]">
                <h3 className="text-xs font-semibold text-slate-900 mb-3">
                  OS Execution Constraints
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Network Requirement
                    </label>
                    <select
                      value={network}
                      onChange={(e) => setNetwork(e.target.value as NetworkConstraint)}
                      className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-sm"
                    >
                      <option value="any">Any Network (Wi-Fi or Cellular)</option>
                      <option value="unmetered">Unmetered / Wi-Fi Only</option>
                      <option value="offline-allowed">Offline Allowed (Local)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Minimum Battery Threshold ({minBatteryPct}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={80}
                      step={5}
                      value={minBatteryPct}
                      onChange={(e) => setMinBatteryPct(Number(e.target.value))}
                      className="w-full accent-indigo-600 mt-2"
                    />
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chargingOnly}
                      onChange={(e) => setChargingOnly(e.target.checked)}
                      className="rounded accent-indigo-600"
                    />
                    <span>Require AC Charging Only</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowInPowerSaver}
                      onChange={(e) => setAllowInPowerSaver(e.target.checked)}
                      className="rounded accent-indigo-600"
                    />
                    <span>Allow Execution in Power Saver Mode</span>
                  </label>
                </div>
              </div>
            </form>
          )}

          {activeTab === 'history' && task && (
            <div className="space-y-3">
              {taskLogs.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No runs recorded for this task yet. Click Run Now to dispatch immediately.
                </div>
              ) : (
                taskLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-indigo-950/[0.08] bg-white/70 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <StatusLabel status={log.status} />
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {new Date(log.finishedAt).toLocaleTimeString()} · {log.durationMs}ms
                      </span>
                    </div>
                    <div className="text-xs text-slate-700">{log.reason}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      run: {log.id} · trigger: {log.triggerSource} · exit {log.exitCode} · attempt #{Math.max(1, log.attempt)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'json' && task && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">
                  Serializable Task Definition
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(task, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${task.id}.json`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white border border-indigo-200/70 text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copied ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                </div>
              </div>
              <pre className="rounded-xl bg-slate-900 text-indigo-100 p-4 text-xs font-mono overflow-x-auto">
                {JSON.stringify(task, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        {activeTab === 'config' && (
          <div className="px-6 py-4 border-t border-indigo-950/[0.08] flex items-center justify-end gap-3 bg-white/60">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="task-config-form"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
            >
              {mode === 'create' ? 'Register Task' : 'Save Configuration'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
