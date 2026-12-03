import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  Play,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { LogStatus, PriorityTier, TaskStatus } from '../types/scheduler';

interface StatusLabelProps {
  status: TaskStatus | LogStatus;
  compact?: boolean;
}

export const StatusLabel: React.FC<StatusLabelProps> = ({ status, compact = false }) => {
  const config: Record<
    TaskStatus | LogStatus,
    { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }
  > = {
    running: {
      label: 'Running',
      colorClass: 'text-indigo-700',
      Icon: Play,
    },
    queued: {
      label: 'Queued',
      colorClass: 'text-violet-700',
      Icon: Clock,
    },
    ready: {
      label: 'Ready',
      colorClass: 'text-slate-700',
      Icon: CheckCircle2,
    },
    deferred: {
      label: 'Deferred',
      colorClass: 'text-amber-700',
      Icon: ShieldAlert,
    },
    retrying: {
      label: 'Retrying',
      colorClass: 'text-amber-700',
      Icon: RefreshCw,
    },
    completed: {
      label: 'Completed',
      colorClass: 'text-emerald-700',
      Icon: CheckCircle2,
    },
    failed: {
      label: 'Failed',
      colorClass: 'text-rose-700',
      Icon: XCircle,
    },
    paused: {
      label: 'Paused',
      colorClass: 'text-slate-500',
      Icon: PauseCircle,
    },
    cancelled: {
      label: 'Cancelled',
      colorClass: 'text-slate-500',
      Icon: AlertTriangle,
    },
  };

  const entry = config[status];
  const Icon = entry.Icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${entry.colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{compact ? entry.label : entry.label}</span>
    </span>
  );
};

export const PriorityLabel: React.FC<{ priority: PriorityTier; score?: number; agingBoost?: number }> = ({
  priority,
  score,
  agingBoost,
}) => {
  const colorMap: Record<PriorityTier, string> = {
    critical: 'text-rose-700 font-semibold',
    high: 'text-indigo-700 font-semibold',
    normal: 'text-slate-700 font-medium',
    low: 'text-slate-500 font-medium',
  };

  const labelMap: Record<PriorityTier, string> = {
    critical: 'Critical',
    high: 'High',
    normal: 'Normal',
    low: 'Low',
  };

  return (
    <div className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span className={`text-xs ${colorMap[priority]}`}>{labelMap[priority]}</span>
      {typeof score === 'number' && (
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          {score.toFixed(1)}
          {agingBoost && agingBoost > 0 ? ` (+${agingBoost.toFixed(1)})` : ''}
        </span>
      )}
    </div>
  );
};
