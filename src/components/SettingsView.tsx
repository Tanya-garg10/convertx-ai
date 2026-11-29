import React, { useState } from 'react';
import { CheckCircle2, RefreshCw, Send, AlertCircle } from 'lucide-react';
import { FLAG_KEY, PRIMARY_METRIC_EVENT, flushFlagsmithBuffer } from '../lib/flagsmithClient';
import type { ClientConfig } from '../types/experiment';

interface SettingsViewProps {
  config: ClientConfig;
  visitorId: string;
  flagsmithConnected: boolean;
  flagsmithError: string | null;
  onRotateVisitor: () => Promise<void>;
  onNotify: (title: string, description?: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  visitorId,
  flagsmithConnected,
  flagsmithError,
  onRotateVisitor,
  onNotify,
}) => {
  const [flushing, setFlushing] = useState(false);
  const [rotating, setRotating] = useState(false);

  const handleFlush = async () => {
    setFlushing(true);
    await flushFlagsmithBuffer();
    setFlushing(false);
    onNotify('Flagsmith Buffer Flushed', 'All buffered exposure and conversion events were sent.', 'success');
  };

  const handleRotate = async () => {
    setRotating(true);
    await onRotateVisitor();
    setRotating(false);
    onNotify('Visitor Identity Rotated', 'Generated a new persistent UUID and re-identified in Flagsmith.', 'info');
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium text-indigo-700 mb-1">
          Integration Diagnostics & Application Information
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Connection status for Flagsmith Experimentation, environment configuration, Gemini AI, and visitor identity.
        </p>
      </div>

      {/* Integration Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">Flagsmith Connection Status</p>
              <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                Flagsmith Experimentation
              </h2>
            </div>
            {flagsmithConnected ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                <AlertCircle className="w-4 h-4" />
                Key Not Configured
              </span>
            )}
          </div>

          <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
            <div className="flex justify-between">
              <span>Environment Config Status</span>
              <span className="font-mono text-slate-900">
                {config.flagsmithEnvironmentKey
                  ? `Set (${config.flagsmithEnvironmentKey.slice(0, 8)}…)`
                  : 'Missing'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>SDK Event Pipeline (enableEvents)</span>
              <span className="font-mono text-slate-900">true</span>
            </div>
            <div className="flex justify-between">
              <span>Experiment Flag Key</span>
              <span className="font-mono text-slate-900">{FLAG_KEY}</span>
            </div>
            <div className="flex justify-between">
              <span>Primary Metric Event</span>
              <span className="font-mono text-slate-900">{PRIMARY_METRIC_EVENT}</span>
            </div>
          </div>

          {!flagsmithConnected && (
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg p-3">
              {flagsmithError ||
                'Add VITE_FLAGSMITH_ENVIRONMENT_KEY (or NEXT_PUBLIC_FLAGSMITH_ENVIRONMENT_KEY) in Secrets or .env.local to connect Flagsmith Cloud.'}
            </p>
          )}
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">Gemini API Connection Status</p>
              <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                Server-Side AI Engine
              </h2>
            </div>
            {config.geminiConfigured ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                <AlertCircle className="w-4 h-4" />
                Key Not Configured
              </span>
            )}
          </div>

          <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
            <div className="flex justify-between">
              <span>Server Endpoint</span>
              <span className="font-mono text-slate-900">/api/insights</span>
            </div>
            <div className="flex justify-between">
              <span>Model</span>
              <span className="font-mono text-slate-900">gemini-4-hydrogen</span>
            </div>
            <div className="flex justify-between">
              <span>Demo & Simulated Mode Status</span>
              <span className="text-slate-900">Separated from Live Traffic</span>
            </div>
            <div className="flex justify-between">
              <span>Application Info</span>
              <span className="text-slate-900">ConvertX AI · Hackathon MVP</span>
            </div>
          </div>
        </div>
      </div>

      {/* Visitor Identity Controls */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Active Visitor UUID Identity
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Persistent UUID used across Flagsmith <span className="font-mono">identify()</span>,
              exposure logging, and conversion events.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRotate}
              disabled={rotating}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
              Rotate Visitor UUID
            </button>
            <button
              type="button"
              onClick={handleFlush}
              disabled={flushing || !flagsmithConnected}
              className="px-3.5 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100/70 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {flushing ? 'Flushing…' : 'Flush Event Buffer'}
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 font-mono text-xs text-slate-800 break-all">
          {visitorId}
        </div>
      </div>
    </div>
  );
};
