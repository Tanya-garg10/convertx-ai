import React, { useState } from 'react';
import { useFlags } from '@flagsmith/flagsmith/react';
import type { IFlagsmithFeature } from '@flagsmith/flagsmith/types';
import { ArrowRight, Check, Copy, ExternalLink, Play, AlertCircle } from 'lucide-react';
import {
  runSimulatedFlagsmithTraffic,
  type SimulatedRunReport,
} from '../lib/flagsmithClient';
import { FLAG_KEYS, isFeatureFlagEnabled } from '../lib/flagsConfig';
import type {
  AnalyticsSummary,
  CheckoutVariant,
  ExperimentEventType,
  TrafficMode,
} from '../types/experiment';
import type { AppRoute } from './LandingPage';

interface ExperimentLabProps {
  flagsmithConnected: boolean;
  flagsmithEnvironmentKey: string;
  summary: AnalyticsSummary;
  onRecordServerEvent: (
    eventType: ExperimentEventType,
    variant: CheckoutVariant,
    mode: TrafficMode,
    metadata?: Record<string, unknown>,
    customVisitorId?: string
  ) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

const CLI_SNIPPET = `# 1. Install & authenticate Flagsmith CLI v2+
npm install -g flagsmith
flagsmith login

# 2. Verify environment warehouse before starting experiment
# Environment Settings -> Warehouse -> Enable Flagsmith Managed Warehouse

# 3. Experiment configuration
# Flag: checkout_layout (Multivariate)
# Control: control / standard (50%) | Variation: compact (50%)
# Primary Metric: Checkout Completed | event: checkout_completed | aggregation: occurrence | direction: up`;

export const ExperimentLab: React.FC<ExperimentLabProps> = ({
  flagsmithConnected,
  flagsmithEnvironmentKey,
  summary,
  onRecordServerEvent,
  onNavigate,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);

  // demo_traffic_simulator_enabled — real Flagsmith release flag
  const featureFlags = useFlags([FLAG_KEYS.DEMO_TRAFFIC_SIMULATOR_ENABLED]) as unknown as Record<
    string,
    IFlagsmithFeature
  >;
  const simulatorEnabled = isFeatureFlagEnabled(
    featureFlags[FLAG_KEYS.DEMO_TRAFFIC_SIMULATOR_ENABLED]
  );

  // Simulated Traffic Runner state
  const [simCount, setSimCount] = useState(8);
  const [stdRate, setStdRate] = useState(40);
  const [cmpRate, setCmpRate] = useState(65);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simProgress, setSimProgress] = useState(0);
  const [lastReport, setLastReport] = useState<SimulatedRunReport | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(CLI_SNIPPET);
      setCopied(true);
      onNotify('Copied Flagsmith CLI Notes', undefined, 'info');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleRunSimulation = async () => {
    if (!flagsmithConnected || !flagsmithEnvironmentKey) return;
    setIsSimulating(true);
    setSimProgress(0);
    setLastReport(null);

    const report = await runSimulatedFlagsmithTraffic({
      environmentKey: flagsmithEnvironmentKey,
      visitorCount: simCount,
      standardCompletionRatePct: stdRate,
      compactCompletionRatePct: cmpRate,
      onRecordServerEvent: async (simVisitorId, eventType, variant, metadata) => {
        await onRecordServerEvent(
          eventType,
          variant,
          'simulated_flagsmith',
          metadata,
          simVisitorId
        );
      },
      onProgress: (completed) => setSimProgress(completed),
    });

    setIsSimulating(false);
    setLastReport(report);
    onNotify(
      `Simulated ${report.totalVisitors} Flagsmith Visitors`,
      `Standard: ${report.standardAssigned}, Compact: ${report.compactAssigned}, Completions: ${report.completionsSent}. All buffered events flushed.`,
      'success'
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700 mb-1">
            Experiment Management & Traffic Runner
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Experiment Lab
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review experiment configuration, hypothesis, live results, and Flagsmith SDK traffic testing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="https://app.flagsmith.com"
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            Open Flagsmith Experiment
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={() => onNavigate('checkout')}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            Open Checkout Preview
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Default Experiment Details */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Default Experiment · Start Date: Nov 28, 2026</p>
            <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
              Checkout Friction Optimization
            </h2>
          </div>
          <span className={`text-xs font-medium ${flagsmithConnected ? 'text-emerald-700' : 'text-amber-700'}`}>
            {flagsmithConnected ? 'Status: SDK Connected (Flagsmith)' : 'Status: Awaiting Environment Key'}
          </span>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Hypothesis</p>
          <p className="text-base text-slate-900 leading-relaxed">
            A simplified three-field guest checkout will achieve a higher checkout completion rate
            than a traditional six-field account-based checkout.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-3 border-t border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Feature Flag</p>
            <p className="font-mono text-sm font-semibold text-slate-900 mt-1">checkout_layout</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Traffic Allocation</p>
            <p className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">50% Control / 50% Variation</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Primary Metric</p>
            <p className="font-mono text-sm font-semibold text-indigo-700 mt-1">checkout_completed</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Current Results</p>
            <p className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
              {summary.totalExposures > 0
                ? `A: ${summary.standard.completionRate}% vs B: ${summary.compact.completionRate}%`
                : 'Collecting data'}
            </p>
          </div>
        </div>
      </div>

      {/* Variants */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Control · 50% Traffic</p>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                Variant A — Standard Checkout
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md">
              control / standard
            </span>
          </div>
          <p className="text-sm text-slate-600">
            Traditional six-field checkout experience requiring customer account registration before
            placing the Everyday Sneakers (₹2,499) order.
          </p>
          <ul className="space-y-1.5 text-xs text-slate-700 pt-2 border-t border-slate-100">
            <li>01. Full Name · 02. Email Address · 03. Phone Number</li>
            <li>04. Address · 05. City · 06. Postal Code</li>
            <li className="font-medium text-slate-900 pt-1">Mandatory account registration enabled</li>
          </ul>
        </div>

        <div className="bg-white border border-indigo-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-indigo-700">Variation · 50% Traffic</p>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                Variant B — Compact Checkout
              </h3>
            </div>
            <span className="font-mono text-xs text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md">
              compact
            </span>
          </div>
          <p className="text-sm text-slate-600">
            Simplified three-field checkout with guest checkout enabled and zero mandatory account
            creation gate.
          </p>
          <ul className="space-y-1.5 text-xs text-slate-700 pt-2 border-t border-slate-100">
            <li>01. Full Name · 02. Phone Number · 03. Delivery Address</li>
            <li className="font-medium text-indigo-700 pt-1">Guest checkout enabled</li>
          </ul>
        </div>
      </div>

      {/* Simulated Traffic Runner (Official Flagsmith SDK Only) */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-indigo-700">
              Simulated Traffic · Official Flagsmith SDK Only
            </p>
            <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
              Safe Multi-Visitor Experiment Runner
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Spins up isolated Flagsmith SDK instances with unique UUIDs, fetches real assigned
              variations from Flagsmith, records exposures + conversions, and flushes events before exiting.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunSimulation}
            disabled={!flagsmithConnected || !simulatorEnabled || isSimulating}
            className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            {isSimulating
              ? `Running (${simProgress}/${simCount})…`
              : `Run ${simCount} Simulated Visitors`}
          </button>
        </div>

        {!simulatorEnabled ? (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>
              The simulated traffic runner is disabled by the Flagsmith feature flag{' '}
              <span className="font-mono">demo_traffic_simulator_enabled</span>. Enable it in
              Flagsmith to generate simulated experiment visitors.
            </span>
          </div>
        ) : !flagsmithConnected ? (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-slate-700">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              Simulated traffic requires a configured Flagsmith Environment Key so variations and
              exposures are processed by Flagsmith Cloud rather than fabricated locally.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label htmlFor="sim-count" className="block font-medium text-slate-700 mb-1.5">
                Unique Simulated Visitors
              </label>
              <select
                id="sim-count"
                value={simCount}
                onChange={(e) => setSimCount(Number(e.target.value))}
                disabled={isSimulating}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
              >
                <option value={4}>4 visitors</option>
                <option value={8}>8 visitors</option>
                <option value={16}>16 visitors</option>
                <option value={24}>24 visitors</option>
              </select>
            </div>
            <div>
              <label htmlFor="std-prob" className="block font-medium text-slate-700 mb-1.5">
                Standard Completion Probability (%)
              </label>
              <input
                id="std-prob"
                type="number"
                min={0}
                max={100}
                value={stdRate}
                onChange={(e) => setStdRate(Math.min(100, Math.max(0, Number(e.target.value))))}
                disabled={isSimulating}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cmp-prob" className="block font-medium text-slate-700 mb-1.5">
                Compact Completion Probability (%)
              </label>
              <input
                id="cmp-prob"
                type="number"
                min={0}
                max={100}
                value={cmpRate}
                onChange={(e) => setCmpRate(Math.min(100, Math.max(0, Number(e.target.value))))}
                disabled={isSimulating}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
              />
            </div>
          </div>
        )}

        {lastReport && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div>
              <p className="text-slate-500">Visitors Run</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                {lastReport.totalVisitors}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Standard Assigned</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                {lastReport.standardAssigned}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Compact Assigned</p>
              <p className="font-mono font-semibold text-indigo-700 mt-0.5 tabular-nums">
                {lastReport.compactAssigned}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Completed Sent</p>
              <p className="font-mono font-semibold text-emerald-700 mt-0.5 tabular-nums">
                {lastReport.completionsSent}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Enrolled in Exp.</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                {lastReport.inExperimentCount}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* CLI Setup Guide */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Flagsmith CLI v2 & Warehouse Setup
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verify warehouse connection and multivariate variation keys before starting the experiment.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy CLI Steps'}
          </button>
        </div>

        <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
          {CLI_SNIPPET}
        </pre>
      </div>
    </div>
  );
};
