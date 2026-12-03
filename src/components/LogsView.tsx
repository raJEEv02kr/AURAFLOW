import React, { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import { ExecutionLogEntry, LogStatus, TargetApp } from '../types/scheduler';
import { StatusLabel } from './StatusBadge';

interface LogsViewProps {
  logs: ExecutionLogEntry[];
  apps: TargetApp[];
  onInspectTask: (taskId: string) => void;
  onClearLogs: () => void;
  onExportLogs: () => void;
}

export const LogsView: React.FC<LogsViewProps> = ({
  logs,
  apps,
  onInspectTask,
  onClearLogs,
  onExportLogs,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LogStatus | 'all'>('all');
  const [appFilter, setAppFilter] = useState<string>('all');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((entry) => {
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      if (appFilter !== 'all' && entry.appId !== appFilter) return false;
      if (!q) return true;
      return (
        entry.id.toLowerCase().includes(q) ||
        entry.taskName.toLowerCase().includes(q) ||
        entry.appName.toLowerCase().includes(q) ||
        entry.bundleId.toLowerCase().includes(q) ||
        entry.reason.toLowerCase().includes(q) ||
        String(entry.exitCode).includes(q)
      );
    });
  }, [logs, statusFilter, appFilter, searchQuery]);

  return (
    <div className="glass-surface rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-indigo-950/[0.06] flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Execution Audit Log
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Showing {filteredLogs.length} of {logs.length} recorded worker runs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search run ID, task, bundle, exit code..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-indigo-200/70 bg-white/80 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 w-60"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as LogStatus | 'all')}
            aria-label="Filter log status"
            className="rounded-lg border border-indigo-200/70 bg-white/80 px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">All Outcomes</option>
            <option value="completed">Completed</option>
            <option value="deferred">Deferred (Blocked)</option>
            <option value="retrying">Retrying</option>
            <option value="failed">Failed</option>
          </select>

          <select
            value={appFilter}
            onChange={(e) => setAppFilter(e.target.value)}
            aria-label="Filter log target app"
            className="rounded-lg border border-indigo-200/70 bg-white/80 px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">All Target Apps</option>
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onExportLogs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/80 border border-indigo-200/70 text-slate-700 hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={onClearLogs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/80 border border-rose-200 text-rose-700 hover:bg-rose-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Logs</span>
          </button>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">
          No diagnostic log records match the selected filters.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-indigo-950/[0.06] text-[11px] font-medium text-slate-500">
                <th className="py-2.5 pl-5 pr-3">Run ID / Time</th>
                <th className="py-2.5 px-3">Task / Target App</th>
                <th className="py-2.5 px-3">Outcome</th>
                <th className="py-2.5 px-3">Slot / Trigger</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 pl-3 pr-5">Diagnostic Reason & Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-950/[0.05] text-sm">
              {filteredLogs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                return (
                  <React.Fragment key={log.id}>
                    <tr
                      onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                      className="hover:bg-indigo-950/[0.025] cursor-pointer transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3 align-top font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        <div className="text-slate-800 font-medium">{log.id}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {new Date(log.finishedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectTask(log.taskId);
                          }}
                          className="font-medium text-slate-900 hover:text-indigo-700 text-left cursor-pointer"
                        >
                          {log.taskName}
                        </button>
                        <div className="text-xs text-slate-500">
                          {log.appName} · <span className="font-mono text-[11px]">{log.bundleId}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <StatusLabel status={log.status} />
                        <div className="font-mono text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          exit {log.exitCode} · try #{Math.max(1, log.attempt)}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top font-mono text-xs text-slate-600 whitespace-nowrap">
                        <div>{log.workerSlot ? `Slot ${log.workerSlot}` : 'Deferred'}</div>
                        <div className="text-[11px] text-slate-400">{log.triggerSource}</div>
                      </td>
                      <td className="py-3 px-3 align-top font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {log.durationMs} ms
                      </td>
                      <td className="py-3 pl-3 pr-5 align-top text-xs text-slate-600 max-w-[340px]">
                        <div>{log.reason}</div>
                        <div className="text-[11px] text-indigo-700 mt-0.5">
                          {isExpanded ? 'Hide JSON metadata' : 'Inspect JSON metadata'}
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-indigo-950/[0.02]">
                        <td colSpan={6} className="px-5 py-3">
                          <pre className="rounded-xl bg-slate-900 text-indigo-100 p-3 text-xs font-mono overflow-x-auto">
                            {JSON.stringify(
                              {
                                logId: log.id,
                                taskId: log.taskId,
                                bundleId: log.bundleId,
                                startedAt: new Date(log.startedAt).toISOString(),
                                finishedAt: new Date(log.finishedAt).toISOString(),
                                exitCode: log.exitCode,
                                triggerSource: log.triggerSource,
                                metadata: log.metadata,
                              },
                              null,
                              2
                            )}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
