export type NavView = 'overview' | 'registry' | 'logs' | 'policy';

export type TaskType = 'periodic' | 'one-shot-delayed' | 'event-triggered' | 'retry-queue';

export type PriorityTier = 'critical' | 'high' | 'normal' | 'low';

export type BackoffStrategy = 'exponential' | 'linear' | 'fixed';

export type NetworkConstraint = 'any' | 'unmetered' | 'offline-allowed';

export type ExecutionWindow = 'anytime' | 'maintenance-window' | 'off-peak';

export type TaskStatus =
  | 'ready'
  | 'queued'
  | 'deferred'
  | 'running'
  | 'completed'
  | 'failed'
  | 'retrying'
  | 'paused';

export type AppCategory =
  | 'Storage & Cache'
  | 'Telemetry & Logs'
  | 'Search & Indexing'
  | 'Network Sync'
  | 'Session & Auth';

export interface TargetApp {
  id: string;
  name: string;
  bundleId: string;
  category: AppCategory;
  concurrencyCap: number;
  state: 'active' | 'paused';
  ownerService: string;
  createdAt: number;
}

export interface TaskConstraints {
  network: NetworkConstraint;
  chargingOnly: boolean;
  minBatteryPct: number;
  allowInPowerSaver: boolean;
  cpuWeight: number;
}

export interface BackgroundTask {
  id: string;
  appId: string;
  name: string;
  taskType: TaskType;
  priority: PriorityTier;
  intervalSeconds: number;
  executionWindow: ExecutionWindow;
  cooldownSeconds: number;
  commandSpec: string;
  payloadJson: string;
  maxRetries: number;
  backoffStrategy: BackoffStrategy;
  baseBackoffSeconds: number;
  estimatedDurationMs: number;
  constraints: TaskConstraints;
  enabled: boolean;
  paused: boolean;
  status: TaskStatus;
  deferredReason: string | null;
  retryCount: number;
  nextRunAt: number;
  lastRunAt: number | null;
  enqueuedAt: number | null;
  agingBoost: number;
  effectiveScore: number;
  progressPct: number;
  assignedSlot: number | null;
  startedAt: number | null;
  simulateFailureRate: number;
  activeTriggerSource?: TriggerSource;
}

export type NetworkMode = 'wifi' | 'cellular' | 'offline';

export interface DeviceTelemetryState {
  networkMode: NetworkMode;
  batteryPct: number;
  isCharging: boolean;
  powerSaverMode: boolean;
  maxGlobalConcurrency: number;
  schedulerRunning: boolean;
  agingFactorPerMinute: number;
  maintenanceWindowActive: boolean;
  useRealBrowserTelemetry: boolean;
}

export type LogStatus = 'completed' | 'failed' | 'deferred' | 'retrying' | 'cancelled';

export type TriggerSource = 'scheduled' | 'manual' | 'event' | 'retry-backoff' | 'forced';

export interface ExecutionLogEntry {
  id: string;
  taskId: string;
  taskName: string;
  appId: string;
  appName: string;
  bundleId: string;
  startedAt: number;
  finishedAt: number;
  durationMs: number;
  status: LogStatus;
  exitCode: number;
  reason: string;
  workerSlot: number | null;
  attempt: number;
  triggerSource: TriggerSource;
  metadata: Record<string, string | number | boolean>;
}

export interface SessionProfile {
  id: string;
  operatorName: string;
  nodeLabel: string;
  role: string;
  environment: 'Production' | 'Staging' | 'Edge Field';
  createdAt: number;
}

export interface WorkspaceState {
  version: number;
  sessionId: string;
  apps: TargetApp[];
  tasks: BackgroundTask[];
  logs: ExecutionLogEntry[];
  device: DeviceTelemetryState;
  lastTickAt: number;
}

export interface ConstraintEvaluation {
  eligible: boolean;
  reason: string | null;
  blockCode:
    | 'disabled'
    | 'paused'
    | 'app-paused'
    | 'window'
    | 'cooldown'
    | 'network'
    | 'charging'
    | 'battery'
    | 'power-saver'
    | 'app-concurrency'
    | 'global-concurrency'
    | null;
}

export interface QueueItemEvaluation {
  task: BackgroundTask;
  app: TargetApp | undefined;
  evaluation: ConstraintEvaluation;
  agingBoost: number;
  effectiveScore: number;
}
