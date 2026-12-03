import {
  BackgroundTask,
  ConstraintEvaluation,
  DeviceTelemetryState,
  ExecutionLogEntry,
  PriorityTier,
  QueueItemEvaluation,
  TargetApp,
  TriggerSource,
  WorkspaceState,
} from '../types/scheduler';

export const PRIORITY_BASE_WEIGHTS: Record<PriorityTier, number> = {
  critical: 100,
  high: 70,
  normal: 40,
  low: 15,
};

export function calculateAgingBoost(
  task: BackgroundTask,
  device: DeviceTelemetryState,
  now: number
): number {
  if (!task.enqueuedAt || task.status === 'running' || task.paused || !task.enabled) {
    return 0;
  }
  const waitMinutes = Math.max(0, (now - task.enqueuedAt) / 60000);
  const rawBoost = waitMinutes * device.agingFactorPerMinute;
  return Math.min(85, Number(rawBoost.toFixed(1)));
}

export function computeEffectiveScore(
  task: BackgroundTask,
  device: DeviceTelemetryState,
  now: number
): { agingBoost: number; effectiveScore: number } {
  const base = PRIORITY_BASE_WEIGHTS[task.priority];
  const agingBoost = calculateAgingBoost(task, device, now);
  return {
    agingBoost,
    effectiveScore: Number((base + agingBoost).toFixed(1)),
  };
}

export function calculateBackoffMs(task: BackgroundTask, attempt: number): number {
  const baseMs = Math.max(1, task.baseBackoffSeconds) * 1000;
  if (task.backoffStrategy === 'exponential') {
    return baseMs * Math.pow(2, Math.max(0, attempt - 1));
  }
  if (task.backoffStrategy === 'linear') {
    return baseMs * Math.max(1, attempt);
  }
  return baseMs;
}

export function evaluateTaskConstraints(
  task: BackgroundTask,
  app: TargetApp | undefined,
  device: DeviceTelemetryState,
  runningTasks: BackgroundTask[],
  now: number,
  options?: { ignoreCooldown?: boolean; ignoreConcurrency?: boolean; ignoreWindow?: boolean }
): ConstraintEvaluation {
  if (!task.enabled) {
    return { eligible: false, reason: 'Task disabled by operator', blockCode: 'disabled' };
  }
  if (task.paused) {
    return { eligible: false, reason: 'Task paused', blockCode: 'paused' };
  }
  if (!app || app.state === 'paused') {
    return {
      eligible: false,
      reason: app ? `Target app ${app.name} is paused` : 'Target app missing',
      blockCode: 'app-paused',
    };
  }

  if (
    !options?.ignoreWindow &&
    task.executionWindow === 'maintenance-window' &&
    !device.maintenanceWindowActive
  ) {
    return {
      eligible: false,
      reason: 'Awaiting maintenance window',
      blockCode: 'window',
    };
  }

  if (
    !options?.ignoreCooldown &&
    task.lastRunAt !== null &&
    now - task.lastRunAt < task.cooldownSeconds * 1000 &&
    task.status !== 'retrying'
  ) {
    const remainingSec = Math.ceil((task.cooldownSeconds * 1000 - (now - task.lastRunAt)) / 1000);
    return {
      eligible: false,
      reason: `Cooldown active (${remainingSec}s remaining)`,
      blockCode: 'cooldown',
    };
  }

  if (task.constraints.network === 'unmetered' && device.networkMode !== 'wifi') {
    return {
      eligible: false,
      reason: `Requires unmetered Wi-Fi (currently ${device.networkMode})`,
      blockCode: 'network',
    };
  }

  if (task.constraints.network === 'any' && device.networkMode === 'offline') {
    return {
      eligible: false,
      reason: 'Requires active network (device offline)',
      blockCode: 'network',
    };
  }

  if (task.constraints.chargingOnly && !device.isCharging) {
    return {
      eligible: false,
      reason: 'Requires AC charging power',
      blockCode: 'charging',
    };
  }

  if (device.batteryPct < task.constraints.minBatteryPct) {
    return {
      eligible: false,
      reason: `Battery ${device.batteryPct}% below ${task.constraints.minBatteryPct}% threshold`,
      blockCode: 'battery',
    };
  }

  if (device.powerSaverMode && !task.constraints.allowInPowerSaver) {
    return {
      eligible: false,
      reason: 'Blocked by Power Saver policy',
      blockCode: 'power-saver',
    };
  }

  if (!options?.ignoreConcurrency) {
    const appRunningCount = runningTasks.filter((t) => t.appId === task.appId).length;
    if (appRunningCount >= app.concurrencyCap) {
      return {
        eligible: false,
        reason: `App concurrency cap reached (${appRunningCount}/${app.concurrencyCap})`,
        blockCode: 'app-concurrency',
      };
    }

    if (runningTasks.length >= device.maxGlobalConcurrency) {
      return {
        eligible: false,
        reason: `All global worker slots occupied (${runningTasks.length}/${device.maxGlobalConcurrency})`,
        blockCode: 'global-concurrency',
      };
    }
  }

  return { eligible: true, reason: null, blockCode: null };
}

export function buildDeterministicQueueSnapshot(
  tasks: BackgroundTask[],
  apps: TargetApp[],
  device: DeviceTelemetryState,
  now: number
): QueueItemEvaluation[] {
  const appMap = new Map(apps.map((a) => [a.id, a]));
  const runningTasks = tasks.filter((t) => t.status === 'running');

  return tasks
    .filter((t) => t.status !== 'running')
    .map((task) => {
      const app = appMap.get(task.appId);
      const evaluation = evaluateTaskConstraints(task, app, device, runningTasks, now);
      const { agingBoost, effectiveScore } = computeEffectiveScore(task, device, now);
      return {
        task,
        app,
        evaluation,
        agingBoost,
        effectiveScore,
      };
    })
    .sort((a, b) => {
      // Eligible tasks sort ahead of blocked/paused tasks, then by effective score descending
      if (a.evaluation.eligible !== b.evaluation.eligible) {
        return a.evaluation.eligible ? -1 : 1;
      }
      if (b.effectiveScore !== a.effectiveScore) {
        return b.effectiveScore - a.effectiveScore;
      }
      const aEnq = a.task.enqueuedAt ?? a.task.nextRunAt;
      const bEnq = b.task.enqueuedAt ?? b.task.nextRunAt;
      if (aEnq !== bEnq) {
        return aEnq - bEnq;
      }
      return a.task.id.localeCompare(b.task.id);
    });
}

function createLogId(prefix: string, now: number): string {
  return `${prefix}-${now}-${Math.random().toString(36).slice(2, 7)}`;
}

function pickFreeSlot(runningTasks: BackgroundTask[], maxSlots: number): number | null {
  const used = new Set(runningTasks.map((t) => t.assignedSlot).filter((s): s is number => s !== null));
  for (let slot = 1; slot <= maxSlots; slot++) {
    if (!used.has(slot)) return slot;
  }
  return null;
}

function shouldSimulateFailure(task: BackgroundTask, now: number): boolean {
  try {
    const parsed = JSON.parse(task.payloadJson) as { simulateTransientError?: boolean };
    if (parsed && parsed.simulateTransientError === true) {
      return true;
    }
  } catch {
    // ignore malformed json
  }
  if (task.simulateFailureRate <= 0) return false;
  // Deterministic-feeling pseudo-random hash mixed with timestamp
  const seed = ((now / 500) | 0) + task.id.length * 17 + task.retryCount * 31;
  const pseudo = Math.abs(Math.sin(seed) * 10000) % 1;
  return pseudo < task.simulateFailureRate;
}

export function stepSchedulerTick(state: WorkspaceState, now = Date.now()): WorkspaceState {
  const appMap = new Map(state.apps.map((a) => [a.id, a]));
  let nextLogs = [...state.logs];
  let nextTasks = state.tasks.map((t) => ({ ...t }));

  // 1. Advance active running tasks & handle completions / retries
  for (let i = 0; i < nextTasks.length; i++) {
    const task = nextTasks[i];
    if (task.status !== 'running' || task.startedAt === null) continue;

    const app = appMap.get(task.appId);
    const elapsed = Math.max(0, now - task.startedAt);
    const pct = Math.min(100, Math.round((elapsed / Math.max(800, task.estimatedDurationMs)) * 100));

    if (elapsed < task.estimatedDurationMs) {
      task.progressPct = pct;
      continue;
    }

    // Finished execution
    const failed = shouldSimulateFailure(task, now);
    const slot = task.assignedSlot;
    const durationMs = elapsed;
    const attemptNum = task.retryCount + 1;

    if (failed) {
      if (task.retryCount < task.maxRetries) {
        const nextAttempt = task.retryCount + 1;
        const backoffMs = calculateBackoffMs(task, nextAttempt);
        task.status = 'retrying';
        task.retryCount = nextAttempt;
        task.nextRunAt = now + backoffMs;
        task.lastRunAt = now;
        task.enqueuedAt = now;
        task.progressPct = 0;
        task.assignedSlot = null;
        task.startedAt = null;
        task.deferredReason = `Retry ${nextAttempt}/${task.maxRetries} scheduled in ${Math.round(backoffMs / 1000)}s (${task.backoffStrategy} backoff)`;

        nextLogs.unshift({
          id: createLogId('log', now),
          taskId: task.id,
          taskName: task.name,
          appId: task.appId,
          appName: app?.name ?? 'Unknown App',
          bundleId: app?.bundleId ?? 'unknown.bundle',
          startedAt: now - durationMs,
          finishedAt: now,
          durationMs,
          status: 'retrying',
          exitCode: 503,
          reason: `Transient worker fault; ${task.backoffStrategy} backoff ${Math.round(backoffMs / 1000)}s (attempt ${nextAttempt}/${task.maxRetries})`,
          workerSlot: slot,
          attempt: attemptNum,
          triggerSource: attemptNum > 1 ? 'retry-backoff' : 'scheduled',
          metadata: {
            backoffStrategy: task.backoffStrategy,
            backoffSeconds: Math.round(backoffMs / 1000),
            networkMode: state.device.networkMode,
            batteryPct: state.device.batteryPct,
          },
        });
      } else {
        task.status = 'failed';
        task.lastRunAt = now;
        task.nextRunAt = now + task.intervalSeconds * 1000;
        task.enqueuedAt = null;
        task.progressPct = 0;
        task.assignedSlot = null;
        task.startedAt = null;
        task.deferredReason = `Exhausted max retries (${task.maxRetries})`;

        nextLogs.unshift({
          id: createLogId('log', now),
          taskId: task.id,
          taskName: task.name,
          appId: task.appId,
          appName: app?.name ?? 'Unknown App',
          bundleId: app?.bundleId ?? 'unknown.bundle',
          startedAt: now - durationMs,
          finishedAt: now,
          durationMs,
          status: 'failed',
          exitCode: 1,
          reason: `Failed after ${task.maxRetries} retry attempts; check command spec or upstream availability`,
          workerSlot: slot,
          attempt: attemptNum,
          triggerSource: attemptNum > 1 ? 'retry-backoff' : 'scheduled',
          metadata: {
            maxRetries: task.maxRetries,
            commandSpec: task.commandSpec,
            networkMode: state.device.networkMode,
          },
        });
      }
    } else {
      const wasRetry = task.retryCount > 0;
      const recordedTrigger =
        task.activeTriggerSource ?? (wasRetry ? 'retry-backoff' : 'scheduled');
      task.status = task.taskType === 'one-shot-delayed' ? 'completed' : 'ready';
      task.lastRunAt = now;
      task.nextRunAt =
        task.taskType === 'one-shot-delayed'
          ? now + 86400000
          : now + task.intervalSeconds * 1000;
      task.retryCount = 0;
      task.enqueuedAt = null;
      task.agingBoost = 0;
      task.effectiveScore = PRIORITY_BASE_WEIGHTS[task.priority];
      task.progressPct = 0;
      task.assignedSlot = null;
      task.startedAt = null;
      task.deferredReason = null;
      task.activeTriggerSource = undefined;

      if (task.taskType === 'one-shot-delayed') {
        task.enabled = false;
      }

      nextLogs.unshift({
        id: createLogId('log', now),
        taskId: task.id,
        taskName: task.name,
        appId: task.appId,
        appName: app?.name ?? 'Unknown App',
        bundleId: app?.bundleId ?? 'unknown.bundle',
        startedAt: now - durationMs,
        finishedAt: now,
        durationMs,
        status: 'completed',
        exitCode: 0,
        reason: wasRetry
          ? `Recovered cleanly on attempt #${attemptNum} (${task.commandSpec.split(' ')[0]})`
          : `Executed cleanly (${task.commandSpec.split(' ')[0]})`,
        workerSlot: slot,
        attempt: attemptNum,
        triggerSource: recordedTrigger,
        metadata: {
          cpuWeight: task.constraints.cpuWeight,
          networkMode: state.device.networkMode,
          batteryPct: state.device.batteryPct,
          isCharging: state.device.isCharging,
        },
      });
    }
  }

  // 2. Evaluate constraints & enqueue due tasks
  const runningTasks = nextTasks.filter((t) => t.status === 'running');

  for (let i = 0; i < nextTasks.length; i++) {
    const task = nextTasks[i];
    if (task.status === 'running') continue;

    if (!task.enabled || task.paused) {
      task.status = 'paused';
      task.deferredReason = !task.enabled ? 'Disabled by operator' : 'Paused';
      task.agingBoost = 0;
      task.effectiveScore = PRIORITY_BASE_WEIGHTS[task.priority];
      continue;
    }

    const app = appMap.get(task.appId);
    const isDue = now >= task.nextRunAt || task.status === 'queued' || task.status === 'deferred';

    if (!isDue && task.status !== 'retrying') {
      const constraintOnly = evaluateTaskConstraints(task, app, state.device, runningTasks, now, {
        ignoreCooldown: true,
        ignoreConcurrency: true,
      });
      if (!constraintOnly.eligible && constraintOnly.blockCode !== 'cooldown') {
        task.status = 'deferred';
        task.deferredReason = constraintOnly.reason;
      } else {
        task.status = 'ready';
        task.deferredReason = null;
      }
      const scored = computeEffectiveScore(task, state.device, now);
      task.agingBoost = scored.agingBoost;
      task.effectiveScore = scored.effectiveScore;
      continue;
    }

    // Task is due or retrying
    if (task.status === 'retrying' && now < task.nextRunAt) {
      const secLeft = Math.ceil((task.nextRunAt - now) / 1000);
      task.deferredReason = `Retry ${task.retryCount}/${task.maxRetries} backoff (${secLeft}s remaining)`;
      const scored = computeEffectiveScore(task, state.device, now);
      task.agingBoost = scored.agingBoost;
      task.effectiveScore = scored.effectiveScore;
      continue;
    }

    if (!task.enqueuedAt) {
      task.enqueuedAt = now;
    }

    const evalResult = evaluateTaskConstraints(task, app, state.device, runningTasks, now);
    const prevReason = task.deferredReason;
    const prevStatus = task.status;

    if (!evalResult.eligible) {
      task.status = 'deferred';
      task.deferredReason = evalResult.reason;
      if (
        evalResult.blockCode !== 'global-concurrency' &&
        evalResult.blockCode !== 'app-concurrency' &&
        evalResult.blockCode !== 'cooldown' &&
        (prevStatus !== 'deferred' || prevReason !== evalResult.reason)
      ) {
        nextLogs.unshift({
          id: createLogId('log', now),
          taskId: task.id,
          taskName: task.name,
          appId: task.appId,
          appName: app?.name ?? 'Unknown App',
          bundleId: app?.bundleId ?? 'unknown.bundle',
          startedAt: now,
          finishedAt: now,
          durationMs: 4,
          status: 'deferred',
          exitCode: 412,
          reason: `Deferred: ${evalResult.reason}`,
          workerSlot: null,
          attempt: task.retryCount,
          triggerSource: 'scheduled',
          metadata: {
            blockCode: evalResult.blockCode ?? 'policy',
            networkMode: state.device.networkMode,
            batteryPct: state.device.batteryPct,
            isCharging: state.device.isCharging,
          },
        });
      }
    } else {
      if (task.status !== 'retrying') {
        task.status = 'queued';
      }
      task.deferredReason = null;
    }

    const scored = computeEffectiveScore(task, state.device, now);
    task.agingBoost = scored.agingBoost;
    task.effectiveScore = scored.effectiveScore;
  }

  // 3. Dispatch eligible queued/retrying tasks if scheduler is running
  if (state.device.schedulerRunning) {
    const candidates = nextTasks
      .filter((t) => (t.status === 'queued' || (t.status === 'retrying' && now >= t.nextRunAt)) && t.enabled && !t.paused)
      .sort((a, b) => {
        if (b.effectiveScore !== a.effectiveScore) return b.effectiveScore - a.effectiveScore;
        const aEnq = a.enqueuedAt ?? a.nextRunAt;
        const bEnq = b.enqueuedAt ?? b.nextRunAt;
        if (aEnq !== bEnq) return aEnq - bEnq;
        return a.id.localeCompare(b.id);
      });

    for (const candidate of candidates) {
      const currentRunning = nextTasks.filter((t) => t.status === 'running');
      if (currentRunning.length >= state.device.maxGlobalConcurrency) break;

      const app = appMap.get(candidate.appId);
      const check = evaluateTaskConstraints(candidate, app, state.device, currentRunning, now);
      if (!check.eligible) {
        candidate.status = 'deferred';
        candidate.deferredReason = check.reason;
        continue;
      }

      const freeSlot = pickFreeSlot(currentRunning, state.device.maxGlobalConcurrency);
      if (freeSlot === null) break;

      candidate.status = 'running';
      candidate.assignedSlot = freeSlot;
      candidate.startedAt = now;
      candidate.progressPct = 4;
      candidate.deferredReason = null;
    }
  }

  if (nextLogs.length > 200) {
    nextLogs = nextLogs.slice(0, 200);
  }

  return {
    ...state,
    tasks: nextTasks,
    logs: nextLogs,
    lastTickAt: now,
  };
}

export function triggerTaskNow(
  state: WorkspaceState,
  taskId: string,
  options?: { forceBypassConstraints?: boolean; triggerSource?: TriggerSource },
  now = Date.now()
): { nextState: WorkspaceState; dispatched: boolean; message: string } {
  const appMap = new Map(state.apps.map((a) => [a.id, a]));
  const nextTasks = state.tasks.map((t) => ({ ...t }));
  const target = nextTasks.find((t) => t.id === taskId);
  if (!target) {
    return { nextState: state, dispatched: false, message: 'Task not found' };
  }

  if (target.status === 'running') {
    return { nextState: state, dispatched: false, message: 'Task is already executing in a worker slot' };
  }

  const app = appMap.get(target.appId);
  const runningTasks = nextTasks.filter((t) => t.status === 'running');
  const force = Boolean(options?.forceBypassConstraints);

  const check = evaluateTaskConstraints(target, app, state.device, runningTasks, now, {
    ignoreCooldown: true,
    ignoreWindow: force,
    ignoreConcurrency: false,
  });

  if (!force && !check.eligible) {
    target.status = 'deferred';
    target.deferredReason = check.reason;
    const blockedLog: ExecutionLogEntry = {
      id: createLogId('log', now),
      taskId: target.id,
      taskName: target.name,
      appId: target.appId,
      appName: app?.name ?? 'Unknown App',
      bundleId: app?.bundleId ?? 'unknown.bundle',
      startedAt: now,
      finishedAt: now,
      durationMs: 2,
      status: 'deferred',
      exitCode: 412,
      reason: `Manual run blocked: ${check.reason}`,
      workerSlot: null,
      attempt: target.retryCount,
      triggerSource: options?.triggerSource ?? 'manual',
      metadata: {
        blockCode: check.blockCode ?? 'policy',
        networkMode: state.device.networkMode,
        batteryPct: state.device.batteryPct,
      },
    };
    return {
      nextState: {
        ...state,
        tasks: nextTasks,
        logs: [blockedLog, ...state.logs].slice(0, 200),
      },
      dispatched: false,
      message: check.reason ?? 'Blocked by execution policy',
    };
  }

  const slot = pickFreeSlot(runningTasks, state.device.maxGlobalConcurrency);
  const dispatchTrigger: TriggerSource = options?.triggerSource ?? (force ? 'forced' : 'manual');
  if (slot === null) {
    target.enabled = true;
    target.paused = false;
    target.status = 'queued';
    target.enqueuedAt = target.enqueuedAt ?? now;
    target.activeTriggerSource = dispatchTrigger;
    target.deferredReason = 'Queued for next open worker slot';
    return {
      nextState: { ...state, tasks: nextTasks },
      dispatched: false,
      message: 'All worker slots busy; task prioritized at front of queue',
    };
  }

  target.enabled = true;
  target.paused = false;
  target.status = 'running';
  target.assignedSlot = slot;
  target.startedAt = now;
  target.progressPct = 5;
  target.activeTriggerSource = dispatchTrigger;
  target.deferredReason = null;

  return {
    nextState: { ...state, tasks: nextTasks },
    dispatched: true,
    message: `Dispatched to Worker Slot #${slot}`,
  };
}
