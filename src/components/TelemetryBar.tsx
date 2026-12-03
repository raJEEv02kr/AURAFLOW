import React from 'react';
import {
  BatteryCharging,
  BatteryMedium,
  Clock,
  Cpu,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { DeviceTelemetryState, NetworkMode } from '../types/scheduler';
import { BridgeCapabilities } from '../hooks/useDeviceTelemetrySync';

interface TelemetryBarProps {
  device: DeviceTelemetryState;
  capabilities: BridgeCapabilities;
  onUpdateDevice: (patch: Partial<DeviceTelemetryState>) => void;
}

export const TelemetryBar: React.FC<TelemetryBarProps> = ({
  device,
  capabilities,
  onUpdateDevice,
}) => {
  const networkOptions: { id: NetworkMode; label: string; Icon: React.FC<{ className?: string }> }[] = [
    { id: 'wifi', label: 'Wi-Fi', Icon: Wifi },
    { id: 'cellular', label: 'Cellular', Icon: Radio },
    { id: 'offline', label: 'Offline', Icon: WifiOff },
  ];

  return (
    <section
      aria-label="Device and Policy Simulator"
      className="glass-surface rounded-2xl p-4 sm:px-5 sm:py-4"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {/* Network Mode */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Network</span>
            <div className="inline-flex items-center p-0.5 rounded-lg bg-indigo-950/[0.05] border border-indigo-200/50">
              {networkOptions.map(({ id, label, Icon }) => {
                const active = device.networkMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={device.useRealBrowserTelemetry}
                    onClick={() => onUpdateDevice({ networkMode: id })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Battery Level + Charging */}
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap">
              {device.isCharging ? (
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <BatteryMedium className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>Battery</span>
            </span>
            <input
              type="range"
              min={5}
              max={100}
              step={1}
              disabled={device.useRealBrowserTelemetry && capabilities.batteryApi}
              value={device.batteryPct}
              onChange={(e) => onUpdateDevice({ batteryPct: Number(e.target.value) })}
              aria-label="Simulated battery percentage"
              className="w-20 sm:w-24 accent-indigo-600 cursor-pointer disabled:opacity-50"
            />
            <span className="font-mono text-xs font-medium text-slate-800 w-9 text-right tabular-nums">
              {device.batteryPct}%
            </span>
            <button
              type="button"
              disabled={device.useRealBrowserTelemetry && capabilities.batteryApi}
              onClick={() => onUpdateDevice({ isCharging: !device.isCharging })}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                device.isCharging
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-700'
                  : 'bg-white/70 border-indigo-200/60 text-slate-600 hover:text-slate-900'
              }`}
            >
              {device.isCharging ? 'AC Charging' : 'On Battery'}
            </button>
          </div>

          {/* Power Saver & Maintenance Window */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdateDevice({ powerSaverMode: !device.powerSaverMode })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                device.powerSaverMode
                  ? 'bg-amber-50/90 border-amber-200 text-amber-800'
                  : 'bg-white/70 border-indigo-200/60 text-slate-600 hover:text-slate-900'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Power Saver: {device.powerSaverMode ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateDevice({ maintenanceWindowActive: !device.maintenanceWindowActive })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                device.maintenanceWindowActive
                  ? 'bg-indigo-50/90 border-indigo-200 text-indigo-700'
                  : 'bg-white/70 border-indigo-200/60 text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Maint Window: {device.maintenanceWindowActive ? 'Open' : 'Closed'}</span>
            </button>
          </div>
        </div>

        {/* Right cluster: Concurrency slots, Live Telemetry sync, Scheduler toggle */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-indigo-950/[0.06] lg:pt-0 lg:border-t-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/70 border border-indigo-200/60">
            <Cpu className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-xs text-slate-600 whitespace-nowrap">Slots</span>
            <button
              type="button"
              onClick={() =>
                onUpdateDevice({ maxGlobalConcurrency: Math.max(1, device.maxGlobalConcurrency - 1) })
              }
              className="w-5 h-5 rounded text-xs font-semibold text-slate-600 hover:bg-indigo-50 cursor-pointer"
              aria-label="Decrease worker slots"
            >
              -
            </button>
            <span className="font-mono text-xs font-semibold text-slate-900 w-4 text-center tabular-nums">
              {device.maxGlobalConcurrency}
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateDevice({ maxGlobalConcurrency: Math.min(8, device.maxGlobalConcurrency + 1) })
              }
              className="w-5 h-5 rounded text-xs font-semibold text-slate-600 hover:bg-indigo-50 cursor-pointer"
              aria-label="Increase worker slots"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdateDevice({ useRealBrowserTelemetry: !device.useRealBrowserTelemetry })
            }
            title="Sync network and battery state from browser/WebView APIs where supported"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              device.useRealBrowserTelemetry
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'bg-white/70 border-indigo-200/60 text-slate-700 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Host Sync: {device.useRealBrowserTelemetry ? 'Live' : 'Sim'}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateDevice({ schedulerRunning: !device.schedulerRunning })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              device.schedulerRunning
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-slate-800 text-white hover:bg-slate-900'
            }`}
          >
            {device.schedulerRunning ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause Dispatcher</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Resume Dispatcher</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
