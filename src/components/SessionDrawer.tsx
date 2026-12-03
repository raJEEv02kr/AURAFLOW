import React, { useState } from 'react';
import { Check, Download, LogOut, Plus, RotateCcw, UserCheck, X } from 'lucide-react';
import { SessionProfile } from '../types/scheduler';

interface SessionDrawerProps {
  isOpen: boolean;
  sessions: SessionProfile[];
  activeSession: SessionProfile;
  onClose: () => void;
  onSwitchSession: (sessionId: string) => void;
  onCreateSession: (profile: Omit<SessionProfile, 'id' | 'createdAt'>) => void;
  onExportState: () => void;
  onResetDemoData: () => void;
  onSignOut: () => void;
}

export const SessionDrawer: React.FC<SessionDrawerProps> = ({
  isOpen,
  sessions,
  activeSession,
  onClose,
  onSwitchSession,
  onCreateSession,
  onExportState,
  onResetDemoData,
  onSignOut,
}) => {
  const [operatorName, setOperatorName] = useState('');
  const [nodeLabel, setNodeLabel] = useState('');
  const [role, setRole] = useState('Systems Operator');
  const [environment, setEnvironment] = useState<SessionProfile['environment']>('Production');

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!operatorName.trim() || !nodeLabel.trim()) return;
    onCreateSession({
      operatorName: operatorName.trim(),
      nodeLabel: nodeLabel.trim(),
      role: role.trim() || 'Systems Operator',
      environment,
    });
    setOperatorName('');
    setNodeLabel('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-xs">
      <div className="glass-surface-elevated w-full max-w-md h-full flex flex-col overflow-hidden safe-top safe-bottom">
        <div className="px-6 py-4 border-b border-indigo-950/[0.08] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Operator Session & Isolation
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Each session isolates registries, policies, and logs in local storage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close session drawer"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Active Session Summary */}
          <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-indigo-700">Active Session</div>
              <span className="font-mono text-[11px] text-slate-500">
                {activeSession.environment}
              </span>
            </div>
            <div className="mt-1.5 text-sm font-semibold text-slate-900">
              {activeSession.operatorName}
            </div>
            <div className="text-xs text-slate-600">
              {activeSession.nodeLabel} · {activeSession.role}
            </div>
            <div className="mt-2 font-mono text-[11px] text-slate-500">
              Key: auraflow_bg_manager_{activeSession.id}
            </div>
          </div>

          {/* Switch Sessions */}
          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-2.5">
              Available Operator Nodes
            </h3>
            <div className="divide-y divide-indigo-950/[0.06] rounded-xl border border-indigo-950/[0.08] bg-white/70 overflow-hidden">
              {sessions.map((session) => {
                const isActive = session.id === activeSession.id;
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => {
                      onSwitchSession(session.id);
                      onClose();
                    }}
                    className={`w-full px-4 py-3 flex items-center justify-between text-left transition-colors cursor-pointer ${
                      isActive ? 'bg-indigo-50/70' : 'hover:bg-indigo-950/[0.02]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {session.nodeLabel}
                      </div>
                      <div className="text-xs text-slate-500">
                        {session.operatorName} · {session.environment}
                      </div>
                    </div>
                    {isActive && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Create Isolated Session */}
          <form onSubmit={handleCreate} className="space-y-3 pt-4 border-t border-indigo-950/[0.08]">
            <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Create Isolated Session Profile</span>
            </h3>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Operator Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Jordan Patel"
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Node / Cluster Label</label>
              <input
                type="text"
                required
                placeholder="e.g. Android QA Sandbox"
                value={nodeLabel}
                onChange={(e) => setNodeLabel(e.target.value)}
                className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Role</label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Environment</label>
                <select
                  value={environment}
                  onChange={(e) =>
                    setEnvironment(e.target.value as SessionProfile['environment'])
                  }
                  className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="Production">Production</option>
                  <option value="Staging">Staging</option>
                  <option value="Edge Field">Edge Field</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Create & Switch Session</span>
            </button>
          </form>
        </div>

        <div className="px-6 py-4 border-t border-indigo-950/[0.08] bg-white/60 space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExportState}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200/80 bg-white py-2 px-3 text-xs font-medium text-slate-700 hover:bg-indigo-50/40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export State (JSON)</span>
            </button>
            <button
              type="button"
              onClick={onResetDemoData}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/60 py-2 px-3 text-xs font-medium text-amber-800 hover:bg-amber-100/70 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out of Current Session</span>
          </button>
        </div>
      </div>
    </div>
  );
};
