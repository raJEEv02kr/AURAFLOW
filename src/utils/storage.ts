import { createSeedWorkspace, DEFAULT_SESSIONS } from '../data/seedData';
import { SessionProfile, WorkspaceState } from '../types/scheduler';

const SESSIONS_KEY = 'auraflow_bg_sessions_v1';
const ACTIVE_SESSION_KEY = 'auraflow_bg_active_session_v1';

export function getWorkspaceStorageKey(sessionId: string): string {
  return `auraflow_bg_manager_${sessionId}`;
}

export function loadSessions(): SessionProfile[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(DEFAULT_SESSIONS));
      return DEFAULT_SESSIONS;
    }
    const parsed = JSON.parse(raw) as SessionProfile[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Graceful fallback in restricted storage environments
  }
  return DEFAULT_SESSIONS;
}

export function saveSessions(sessions: SessionProfile[]): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // ignore quota errors
  }
}

export function loadActiveSessionId(): string | null {
  try {
    const val = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (val === '__signed_out__') return null;
    return val || DEFAULT_SESSIONS[0].id;
  } catch {
    return DEFAULT_SESSIONS[0].id;
  }
}

export function saveActiveSessionId(sessionId: string | null): void {
  try {
    if (sessionId === null) {
      localStorage.setItem(ACTIVE_SESSION_KEY, '__signed_out__');
    } else {
      localStorage.setItem(ACTIVE_SESSION_KEY, sessionId);
    }
  } catch {
    // ignore
  }
}

export function loadWorkspace(sessionId: string): WorkspaceState {
  try {
    const raw = localStorage.getItem(getWorkspaceStorageKey(sessionId));
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && Array.isArray(parsed.apps) && Array.isArray(parsed.tasks) && parsed.device) {
        return parsed;
      }
    }
  } catch {
    // fallback to seed
  }
  const seeded = createSeedWorkspace(sessionId);
  saveWorkspace(seeded);
  return seeded;
}

export function saveWorkspace(state: WorkspaceState): void {
  try {
    localStorage.setItem(getWorkspaceStorageKey(state.sessionId), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
