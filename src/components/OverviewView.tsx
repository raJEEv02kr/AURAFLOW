import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Cpu,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BackgroundTask,
  DeviceTelemetryState,
  ExecutionLogEntry,
  TargetApp,
} from '../types/scheduler';
import { buildDeterministicQueueSnapshot } from '../engine/policyEngine';
import { ConstraintChips } from './ConstraintChips';
import { PriorityLabel, StatusLabel } from './StatusBadge';

interface OverviewViewProps {
  apps: TargetApp[];
  tasks: BackgroundTask[];
  logs: ExecutionLogEntry[];
  device: DeviceTelemetryState;
  now: number;
  onRunNow: (taskId: string, forceBypass?: boolean) => void;
  onTogglePause: (taskId: string) => void;
  onInspectTask: (taskId: string) => void;
  onNavigateLogs: () => void;
  onNavigateRegistry: () => void;
}

function formatRelativeSeconds(targetMs: number, now: number): string {
  const diffSec = Math.round((targetMs - now) / 1000);
  if (diffSec <= 0) return 'Due now';
  if (diffSec < 60) return `in ${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  const rem = diffSec % 60;
  return `in ${mins}m ${rem}s`;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  apps,
  tasks,
  logs,
  device,
  now,
  onRunNow,
  onTogglePause,
  onInspectTask,
  onNavigateLogs,
  onNavigateRegistry,
}) => {
  const appMap = useMemo(() => new Map(apps.map((a) => [a.id, a])), [apps]);
  const runningTasks = useMemo(() => tasks.filter((t) => t.status === 'running'), [tasks]);
  const queueSnapshot = useMemo(
    () => buildDeterministicQueueSnapshot(tasks, apps, device, now),
    [tasks, apps, device, now]
  );

  const readyOrQueuedCount = queueSnapshot.filter(
    (item) => item.evaluation.eligible && item.task.enabled && !item.task.paused
  ).length;
  const blockedCount = tasks.filter(
    (t) => t.status === 'deferred' || (!t.paused && t.enabled && t.deferredReason && t.status !== 'retrying')
  ).length;
  const retryingCount = tasks.filter((t) => t.status === 'retrying').length;

  const terminalLogs = logs.filter((l) => l.status === 'completed' || l.status === 'failed');
  const completedCount = terminalLogs.filter((l) => l.status === 'completed').length;
  const successRate =
    terminalLogs.length > 0 ? Math.round((completedCount / terminalLogs.length) * 100) : 100;

  const slots = Array.from({ length: device.maxGlobalConcurrency }, (_, idx) => {
    const slotNum = idx + 1;
    const activeTask = runningTasks.find((t) => t.assignedSlot === slotNum) ?? null;
    return { slotNum, activeTask };
  });

  const recentLogs = logs.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* 4-Column Summary Strip (Single Elevation, Hairline Dividers) */}
      <div className="glass-surface rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-indigo-950/[0.07]">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Active Worker Slots</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {runningTasks.length}
            </span>
            <span className="font-mono text-sm text-slate-400 tabular-nums">
              / {device.maxGlobalConcurrency} slots
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {device.schedulerRunning ? 'Dispatcher cycling at 500ms' : 'Dispatcher paused'}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Eligible Queue Depth</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-indigo-700 tabular-nums">
              {readyOrQueuedCount}
            </span>
            <span className="text-xs text-slate-500">ready for slot</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Aging rate: +{device.agingFactorPerMinute} pts/min
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Constraint Blocked / Retry</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
              {blockedCount}
            </span>
            <span className="text-xs text-slate-500">
              deferred · {retryingCount} retrying
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Policy: {device.networkMode.toUpperCase()} · {device.batteryPct}%
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Completion Reliability</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {successRate}%
            </span>
            <span className="text-xs text-slate-500">
              {terminalLogs.length} runs logged
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {apps.filter((a) => a.state === 'active').length} of {apps.length} target apps active
          </div>
        </div>
      </div>

      {/* Worker Slot Matrix + Recent Execution Stream */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Active Worker Slots */}
        <div className="xl:col-span-5 glass-surface rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-indigo-950/[0.06] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Worker Slot Allocation</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live execution slots bounded by global and per-app concurrency caps
              </p>
            </div>
            <span className="font-mono text-xs text-indigo-700 tabular-nums shrink-0">
              {runningTasks.length}/{device.maxGlobalConcurrency} busy
            </span>
          </div>

          <div className="divide-y divide-indigo-950/[0.06]">
            {slots.map(({ slotNum, activeTask }) => {
              const app = activeTask ? appMap.get(activeTask.appId) : undefined;
              const elapsedMs =
                activeTask && activeTask.startedAt ? Math.max(0, now - activeTask.startedAt) : 0;

              return (
                <div key={slotNum} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs font-semibold text-slate-500 w-14 shrink-0 tabular-nums">
                        Slot {String(slotNum).padStart(2, '0')}
                      </span>
                      {activeTask ? (
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onInspectTask(activeTask.id)}
                            className="text-sm font-medium text-slate-900 hover:text-indigo-700 truncate block text-left cursor-pointer"
                          >
                            {activeTask.name}
                          </button>
                          <div className="text-xs text-slate-500 truncate">
                            {app?.name ?? 'Unknown'} ·{' '}
                            <span className="font-mono">{app?.bundleId}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <Cpu className="w-3.5 h-3.5" />
                          <span>Idle — available for immediate dispatch</span>
                        </div>
                      )}
                    </div>

                    {activeTask && (
                      <div className="text-right shrink-0">
                        <div className="font-mono text-xs font-semibold text-indigo-700 tabular-nums">
                          {activeTask.progressPct}%
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {(elapsedMs / 1000).toFixed(1)}s / {(activeTask.estimatedDurationMs / 1000).toFixed(1)}s
                        </div>
                      </div>
                    )}
                  </div>

                  {activeTask && (
                    <div className="mt-2.5 space-y-1.5">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-1.5 rounded-full bg-indigo-950/[0.08] overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 transition-all duration-300"
                            style={{ width: `${activeTask.progressPct}%` }}
                          />
                        </div>
                        <PriorityLabel priority={activeTask.priority} score={activeTask.effectiveScore} />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                        <span className="truncate">{activeTask.commandSpec}</span>
                        <span className="shrink-0">trigger: {activeTask.activeTriggerSource ?? 'scheduled'}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Deterministic Priority Queue */}
        <div className="xl:col-span-7 glass-surface rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-indigo-950/[0.06] flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Deterministic Priority & Aging Queue
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Score = Base Priority (Critical 100 · High 70 · Normal 40 · Low 15) + Wait Aging (+{device.agingFactorPerMinute} pts/min, max +85)
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateRegistry}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Manage Registry</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {queueSnapshot.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All registered background tasks are currently occupying active worker slots.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-indigo-950/[0.06] text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 pl-5 pr-3">Task / Target App</th>
                    <th className="py-2.5 px-3">Priority Score</th>
                    <th className="py-2.5 px-3">Policy State</th>
                    <th className="py-2.5 px-3">Schedule</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-950/[0.05] text-sm">
                  {queueSnapshot.map(({ task, app, evaluation, agingBoost, effectiveScore }) => {
                    const effectiveStatus = !task.enabled || task.paused
                      ? 'paused'
                      : !evaluation.eligible
                        ? 'deferred'
                        : task.status;

                    return (
                      <tr
                        key={task.id}
                        className="hover:bg-indigo-950/[0.025] transition-colors"
                      >
                        <td className="py-3 pl-5 pr-3 align-top">
                          <button
                            type="button"
                            onClick={() => onInspectTask(task.id)}
                            className="font-medium text-slate-900 hover:text-indigo-700 text-left cursor-pointer"
                          >
                            {task.name}
                          </button>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {app?.name ?? 'Unknown'} ·{' '}
                            <span className="font-mono text-[11px]">{task.commandSpec.split(' ')[0]}</span>
                          </div>
                          <ConstraintChips task={task} device={device} />
                        </td>

                        <td className="py-3 px-3 align-top">
                          <PriorityLabel
                            priority={task.priority}
                            score={effectiveScore}
                            agingBoost={agingBoost}
                          />
                        </td>

                        <td className="py-3 px-3 align-top max-w-[230px]">
                          <StatusLabel status={effectiveStatus} />
                          {evaluation.reason && (
                            <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                              {evaluation.reason}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 align-top font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {task.paused || !task.enabled
                            ? 'Suspended'
                            : formatRelativeSeconds(task.nextRunAt, now)}
                        </td>

                        <td className="py-3 pl-3 pr-5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onRunNow(task.id, false)}
                              title="Trigger Run Now (respects constraints)"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Run</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onTogglePause(task.id)}
                              title={task.paused ? 'Resume task' : 'Pause task'}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              {task.paused ? (
                                <RefreshCw className="w-3.5 h-3.5" />
                              ) : (
                                <Pause className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onInspectTask(task.id)}
                              title="Inspect & configure task"
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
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

      {/* Recent Execution Feed */}
      <div className="glass-surface rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-indigo-950/[0.06] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Worker Execution Log</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest task completions, policy deferrals, and retry backoff transitions
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateLogs}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Full Diagnostic Log</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="divide-y divide-indigo-950/[0.05]">
          {recentLogs.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No execution events recorded yet.
            </div>
          ) : (
            recentLogs.map((log) => (
              <div
                key={log.id}
                onClick={() => onInspectTask(log.taskId)}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-indigo-950/[0.02] cursor-pointer transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <StatusLabel status={log.status} />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {log.taskName}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        · {log.appName}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 truncate">{log.reason}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono text-slate-500 tabular-nums shrink-0">
                  <span>{log.workerSlot ? `Slot ${log.workerSlot}` : 'No slot'}</span>
                  <span>{log.durationMs}ms</span>
                  <span>
                    {new Date(log.finishedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Constraint quick notice if all tasks blocked */}
      {device.networkMode === 'offline' && (
        <div className="glass-surface rounded-2xl px-5 py-3.5 flex items-center gap-3 text-xs text-amber-800">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Simulated network is currently Offline. Tasks requiring Any or Unmetered Wi-Fi are automatically deferred while offline-allowed tasks continue running.
          </span>
        </div>
      )}
    </div>
  );
};
