import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { DeviceTelemetryState, WorkspaceState } from '../types/scheduler';
import { BridgeCapabilities } from '../hooks/useDeviceTelemetrySync';
import { PWAInstallButton } from './PWAInstallButton';

interface PolicyViewProps {
  workspace: WorkspaceState;
  capabilities: BridgeCapabilities;
  onUpdateDevice: (patch: Partial<DeviceTelemetryState>) => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (rawJson: string) => { ok: boolean; message: string };
  onResetSampleData: () => void;
}

export const PolicyView: React.FC<PolicyViewProps> = ({
  workspace,
  capabilities,
  onUpdateDevice,
  onExportWorkspace,
  onImportWorkspace,
  onResetSampleData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const { device } = workspace;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportWorkspace(String(reader.result ?? ''));
      setImportFeedback(result.message);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Scheduler Policy & Starvation Governance */}
      <div className="lg:col-span-7 glass-surface rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-indigo-950/[0.06]">
          <h2 className="text-sm font-semibold text-slate-900">
            Scheduler & Constraint Policy Engine
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure deterministic priority aging, global worker concurrency, and host constraints
          </p>
        </div>

        <div className="divide-y divide-indigo-950/[0.06]">
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Anti-Starvation Aging Factor
              </div>
              <div className="text-xs text-slate-500 mt-0.5 max-w-md">
                Points added per minute of queue wait time so low-priority background tasks gradually outrank incoming normal jobs and never starve indefinitely.
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <input
                type="range"
                min={0}
                max={60}
                step={2}
                value={device.agingFactorPerMinute}
                onChange={(e) =>
                  onUpdateDevice({ agingFactorPerMinute: Number(e.target.value) })
                }
                className="w-28 accent-indigo-600 cursor-pointer"
              />
              <span className="font-mono text-xs font-semibold text-indigo-700 w-20 text-right tabular-nums">
                +{device.agingFactorPerMinute} pts/m
              </span>
            </div>
          </div>

          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Global Worker Concurrency Pool
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Maximum simultaneous worker slots across all target applications.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {[1, 2, 3, 4, 6, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onUpdateDevice({ maxGlobalConcurrency: n })}
                  className={`w-8 h-8 rounded-lg font-mono text-xs font-semibold border transition-colors cursor-pointer ${
                    device.maxGlobalConcurrency === n
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white/80 border-indigo-200/70 text-slate-700 hover:bg-white'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Maintenance Window & Power Saver
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Controls whether maintenance-only jobs (like index rebuilds) are eligible and whether non-essential tasks yield to battery saver.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdateDevice({ maintenanceWindowActive: !device.maintenanceWindowActive })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  device.maintenanceWindowActive
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-white border-indigo-200/70 text-slate-600'
                }`}
              >
                Window: {device.maintenanceWindowActive ? 'Open' : 'Closed'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateDevice({ powerSaverMode: !device.powerSaverMode })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  device.powerSaverMode
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-white border-indigo-200/70 text-slate-600'
                }`}
              >
                Saver: {device.powerSaverMode ? 'Active' : 'Off'}
              </button>
            </div>
          </div>

          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Host Device Telemetry Bridge
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Reads live browser/WebView battery and network APIs when supported; falls back safely when restricted.
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateDevice({ useRealBrowserTelemetry: !device.useRealBrowserTelemetry })
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                device.useRealBrowserTelemetry
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-indigo-200/70 text-slate-700'
              }`}
            >
              {device.useRealBrowserTelemetry ? 'Using Host Sensors' : 'Using Manual Simulator'}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Runtime Capabilities, Packaging & Data Portability */}
      <div className="lg:col-span-5 space-y-6">
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-indigo-950/[0.06] flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Runtime & WebView Sensor Support
            </h2>
            <PWAInstallButton />
          </div>
          <div className="divide-y divide-indigo-950/[0.05] text-xs">
            <div className="px-5 py-3 flex items-center justify-between">
              <span className="text-slate-600">Telemetry Bridge Adapter</span>
              <span className="font-mono text-slate-900">{capabilities.bridgeKind}</span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between">
              <span className="text-slate-600">Navigator Online API</span>
              <span className="font-mono text-slate-900">
                {capabilities.onlineApi ? `Supported (${capabilities.liveNetworkMode})` : 'Fallback'}
              </span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between">
              <span className="text-slate-600">Battery Manager API</span>
              <span className="font-mono text-slate-900 tabular-nums">
                {capabilities.batteryApi && capabilities.liveBatteryPct !== null
                  ? `${capabilities.liveBatteryPct}% (${capabilities.liveCharging ? 'Charging' : 'Battery'})`
                  : 'Simulated fallback'}
              </span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between">
              <span className="text-slate-600">Network Information API</span>
              <span className="font-mono text-slate-900">
                {capabilities.connectionApi ? 'Available' : 'Simulated fallback'}
              </span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between">
              <span className="text-slate-600">Capacitor App ID</span>
              <span className="font-mono text-slate-900">com.auraflow.bgmanager</span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between">
              <span className="text-slate-600">Session Storage Key</span>
              <span className="font-mono text-slate-900 truncate max-w-[200px]">
                auraflow_bg_manager_{workspace.sessionId}
              </span>
            </div>
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Configuration Portability & Reset
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Export or import task registries, policy state, and execution logs as JSON, or restore the sample dataset for this session.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportWorkspace}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export State (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white border border-indigo-200/70 text-slate-700 hover:bg-indigo-50/40 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={onResetSampleData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          </div>

          {importFeedback && (
            <div className="text-xs text-indigo-700 font-medium">{importFeedback}</div>
          )}
        </div>
      </div>
    </div>
  );
};
