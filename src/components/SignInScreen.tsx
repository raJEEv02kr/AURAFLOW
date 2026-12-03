import React, { useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { SessionProfile } from '../types/scheduler';
import { BrandMark } from './BrandMark';

interface SignInScreenProps {
  sessions: SessionProfile[];
  onSelectSession: (sessionId: string) => void;
  onCreateSession: (profile: Omit<SessionProfile, 'id' | 'createdAt'>) => void;
}

export const SignInScreen: React.FC<SignInScreenProps> = ({
  sessions,
  onSelectSession,
  onCreateSession,
}) => {
  const [showNew, setShowNew] = useState(false);
  const [operatorName, setOperatorName] = useState('');
  const [nodeLabel, setNodeLabel] = useState('');
  const [environment, setEnvironment] = useState<SessionProfile['environment']>('Production');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!operatorName.trim() || !nodeLabel.trim()) return;
    onCreateSession({
      operatorName: operatorName.trim(),
      nodeLabel: nodeLabel.trim(),
      role: 'Systems Operator',
      environment,
    });
  };

  return (
    <div className="auraflow-backdrop min-h-screen flex items-center justify-center p-4 sm:p-6 safe-top safe-bottom">
      <div className="glass-surface-elevated w-full max-w-lg rounded-2xl overflow-hidden">
        <div className="p-6 sm:p-7 border-b border-indigo-950/[0.06]">
          <div className="flex items-center gap-3">
            <BrandMark className="w-9 h-9 shrink-0 shadow-xs" />
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                AuraFlow — Background Task Manager
              </h1>
              <p className="text-xs text-slate-500">
                Select an operator workspace node or initialize an isolated session
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          <div>
            <h2 className="text-xs font-semibold text-slate-600 mb-2.5">
              Registered Operator Sessions
            </h2>
            <div className="divide-y divide-indigo-950/[0.06] rounded-xl border border-indigo-950/[0.08] bg-white/75 overflow-hidden">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSession(s.id)}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-indigo-50/60 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">{s.nodeLabel}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {s.operatorName} · {s.environment} ·{' '}
                      <span className="font-mono text-[11px]">auraflow_bg_manager_{s.id}</span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-indigo-600 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {!showNew ? (
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-indigo-200 bg-white/80 text-xs font-semibold text-indigo-700 hover:bg-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Operator Session</span>
            </button>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 pt-3 border-t border-indigo-950/[0.08]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Operator Name</label>
                  <input
                    type="text"
                    required
                    value={operatorName}
                    onChange={(e) => setOperatorName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Node Label</label>
                  <input
                    type="text"
                    required
                    value={nodeLabel}
                    onChange={(e) => setNodeLabel(e.target.value)}
                    placeholder="Mobile QA Node"
                    className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Environment</label>
                <select
                  value={environment}
                  onChange={(e) => setEnvironment(e.target.value as SessionProfile['environment'])}
                  className="w-full rounded-lg border border-indigo-200/80 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="Production">Production</option>
                  <option value="Staging">Staging</option>
                  <option value="Edge Field">Edge Field</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="flex-1 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Start Session
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
