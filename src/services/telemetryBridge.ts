import { BackgroundTask, DeviceTelemetryState, NetworkMode, WorkspaceState } from '../types/scheduler';

export interface TelemetrySnapshot {
  networkMode: NetworkMode;
  batteryPct: number | null;
  isCharging: boolean | null;
  powerSaverHint: boolean | null;
  timestamp: number;
}

export interface BridgeCapabilities {
  bridgeKind: 'web-standard' | 'capacitor-android';
  onlineApi: boolean;
  batteryApi: boolean;
  connectionApi: boolean;
  liveBatteryPct: number | null;
  liveCharging: boolean | null;
  liveNetworkMode: NetworkMode;
}

export interface ITelemetryBridge {
  getCapabilities(): BridgeCapabilities;
  readSnapshot(): Promise<TelemetrySnapshot>;
  subscribe(listener: (snapshot: TelemetrySnapshot, capabilities: BridgeCapabilities) => void): () => void;
}

export interface ISchedulerBridge {
  syncTasks(tasks: BackgroundTask[], device: DeviceTelemetryState): Promise<void>;
  enqueueNativeJob(task: BackgroundTask): Promise<{ accepted: boolean; nativeJobId?: string }>;
  cancelNativeJob(taskId: string): Promise<void>;
  exportStateJson(state: WorkspaceState): string;
}

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

interface NavigatorWithExtras extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
  connection?: {
    type?: string;
    effectiveType?: string;
    saveData?: boolean;
    addEventListener?: (type: string, listener: () => void) => void;
    removeEventListener?: (type: string, listener: () => void) => void;
  };
}

function detectNetworkMode(): NetworkMode {
  if (typeof navigator === 'undefined') return 'wifi';
  if (!navigator.onLine) return 'offline';
  const nav = navigator as NavigatorWithExtras;
  const connType = nav.connection?.type;
  if (connType === 'cellular') return 'cellular';
  if (connType === 'none') return 'offline';
  return 'wifi';
}

function isCapacitorRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  return Boolean(win.Capacitor?.isNativePlatform?.()) || window.location.protocol === 'capacitor:';
}

export function createWebTelemetryBridge(): ITelemetryBridge {
  let cachedBatteryPct: number | null = null;
  let cachedCharging: boolean | null = null;

  const buildCapabilities = (): BridgeCapabilities => {
    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithExtras) : undefined;
    return {
      bridgeKind: isCapacitorRuntime() ? 'capacitor-android' : 'web-standard',
      onlineApi: typeof navigator !== 'undefined' && 'onLine' in navigator,
      batteryApi: Boolean(nav && typeof nav.getBattery === 'function'),
      connectionApi: Boolean(nav && nav.connection),
      liveBatteryPct: cachedBatteryPct,
      liveCharging: cachedCharging,
      liveNetworkMode: detectNetworkMode(),
    };
  };

  const readSnapshot = async (): Promise<TelemetrySnapshot> => {
    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithExtras) : undefined;
    if (nav && typeof nav.getBattery === 'function') {
      try {
        const battery = await nav.getBattery();
        cachedBatteryPct = Math.round(battery.level * 100);
        cachedCharging = Boolean(battery.charging);
      } catch {
        // Fallback safely in restricted WebViews
      }
    }
    return {
      networkMode: detectNetworkMode(),
      batteryPct: cachedBatteryPct,
      isCharging: cachedCharging,
      powerSaverHint: nav?.connection?.saveData ?? null,
      timestamp: Date.now(),
    };
  };

  const subscribe = (
    listener: (snapshot: TelemetrySnapshot, capabilities: BridgeCapabilities) => void
  ): (() => void) => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return () => undefined;
    }
    const nav = navigator as NavigatorWithExtras;
    let batteryRef: BatteryManagerLike | null = null;
    let active = true;

    const emit = () => {
      if (!active) return;
      listener(
        {
          networkMode: detectNetworkMode(),
          batteryPct: cachedBatteryPct,
          isCharging: cachedCharging,
          powerSaverHint: nav.connection?.saveData ?? null,
          timestamp: Date.now(),
        },
        buildCapabilities()
      );
    };

    window.addEventListener('online', emit);
    window.addEventListener('offline', emit);
    nav.connection?.addEventListener?.('change', emit);

    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((battery) => {
          if (!active) return;
          batteryRef = battery;
          cachedBatteryPct = Math.round(battery.level * 100);
          cachedCharging = Boolean(battery.charging);
          emit();
          const onBatteryChange = () => {
            cachedBatteryPct = Math.round(battery.level * 100);
            cachedCharging = Boolean(battery.charging);
            emit();
          };
          battery.addEventListener('levelchange', onBatteryChange);
          battery.addEventListener('chargingchange', onBatteryChange);
        })
        .catch(() => {
          emit();
        });
    }

    emit();

    return () => {
      active = false;
      window.removeEventListener('online', emit);
      window.removeEventListener('offline', emit);
      nav.connection?.removeEventListener?.('change', emit);
      if (batteryRef) {
        // Battery listeners are scoped to the instance lifecycle
        batteryRef = null;
      }
    };
  };

  return {
    getCapabilities: buildCapabilities,
    readSnapshot,
    subscribe,
  };
}

let activeTelemetryBridge: ITelemetryBridge | null = null;

export function registerNativeBridge(bridge: ITelemetryBridge): void {
  activeTelemetryBridge = bridge;
}

export function getTelemetryBridge(): ITelemetryBridge {
  if (!activeTelemetryBridge) {
    activeTelemetryBridge = createWebTelemetryBridge();
  }
  return activeTelemetryBridge;
}

export function createSchedulerBridge(): ISchedulerBridge {
  return {
    async syncTasks() {
      // Extension point for Capacitor WorkManager / JobScheduler native plugin sync
    },
    async enqueueNativeJob(task: BackgroundTask) {
      return { accepted: true, nativeJobId: `job_${task.id}` };
    },
    async cancelNativeJob() {
      // Extension point for cancelling native background worker request
    },
    exportStateJson(state: WorkspaceState) {
      return JSON.stringify(state, null, 2);
    },
  };
}
