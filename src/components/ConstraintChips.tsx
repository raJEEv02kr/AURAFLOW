import React from 'react';
import {
  BatteryCharging,
  BatteryMedium,
  Clock,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { BackgroundTask, DeviceTelemetryState } from '../types/scheduler';

interface ConstraintChipsProps {
  task: BackgroundTask;
  device: DeviceTelemetryState;
}

export const ConstraintChips: React.FC<ConstraintChipsProps> = ({ task, device }) => {
  const networkViolated =
    (task.constraints.network === 'unmetered' && device.networkMode !== 'wifi') ||
    (task.constraints.network === 'any' && device.networkMode === 'offline');

  const batteryViolated = device.batteryPct < task.constraints.minBatteryPct;
  const chargingViolated = task.constraints.chargingOnly && !device.isCharging;
  const powerSaverViolated = device.powerSaverMode && !task.constraints.allowInPowerSaver;
  const windowViolated =
    task.executionWindow === 'maintenance-window' && !device.maintenanceWindowActive;

  const chipBase =
    'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] leading-tight whitespace-nowrap';
  const okStyle = 'border-indigo-200/60 bg-white/75 text-slate-600';
  const warnStyle = 'border-amber-300 bg-amber-50/90 text-amber-800 font-medium';

  const networkLabel =
    task.constraints.network === 'unmetered'
      ? 'Wi-Fi'
      : task.constraints.network === 'offline-allowed'
        ? 'Offline OK'
        : 'Net Any';

  return (
    <div className="flex flex-wrap items-center gap-1 mt-1.5">
      <span className={`${chipBase} ${networkViolated ? warnStyle : okStyle}`}>
        {task.constraints.network === 'offline-allowed' ? (
          <WifiOff className="w-2.5 h-2.5 shrink-0" />
        ) : (
          <Wifi className="w-2.5 h-2.5 shrink-0" />
        )}
        <span>{networkLabel}</span>
      </span>

      <span className={`${chipBase} ${batteryViolated ? warnStyle : okStyle}`}>
        <BatteryMedium className="w-2.5 h-2.5 shrink-0" />
        <span>≥{task.constraints.minBatteryPct}%</span>
      </span>

      {task.constraints.chargingOnly && (
        <span className={`${chipBase} ${chargingViolated ? warnStyle : okStyle}`}>
          <BatteryCharging className="w-2.5 h-2.5 shrink-0" />
          <span>AC</span>
        </span>
      )}

      {!task.constraints.allowInPowerSaver && (
        <span className={`${chipBase} ${powerSaverViolated ? warnStyle : okStyle}`}>
          <Zap className="w-2.5 h-2.5 shrink-0" />
          <span>No Saver</span>
        </span>
      )}

      {task.executionWindow !== 'anytime' && (
        <span className={`${chipBase} ${windowViolated ? warnStyle : okStyle}`}>
          <Clock className="w-2.5 h-2.5 shrink-0" />
          <span>{task.executionWindow === 'maintenance-window' ? 'Maint' : 'Off-Peak'}</span>
        </span>
      )}
    </div>
  );
};
