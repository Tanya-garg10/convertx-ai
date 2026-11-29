import React, { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw, Search } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConfirmDialog } from './ConfirmDialog';
import type { AnalyticsSummary, DataScope } from '../types/experiment';
import type { AppRoute } from './LandingPage';

interface DashboardOverviewProps {
  summary: AnalyticsSummary;
  dataScope: DataScope;
  onChangeScope: (scope: DataScope) => void;
  countsByMode: { flagsmith: number; simulated_flagsmith: number; local_preview: number };
  flagsmithConnected: boolean;
  onResetRecorded: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
  isLoading: boolean;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  summary,
  dataScope,
  onChangeScope,
  countsByMode,
  flagsmithConnected,
  onResetRecorded,
  onNavigate,
  onNotify,
  isLoading,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isEmpty =
    summary.totalExposures === 0 &&
    summary.totalStarts === 0 &&
    summary.recentEvents.length === 0;

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return summary.recentEvents;
    return summary.recentEvents.filter(
      (ev) =>
        ev.eventType.toLowerCase().includes(q) ||
        ev.variant.toLowerCase().includes(q) ||
        ev.visitorId.toLowerCase().includes(q) ||
        ev.mode.toLowerCase().includes(q)
    );
  }, [summary.recentEvents, searchQuery]);

  const recordedTotal =
    countsByMode.flagsmith + countsByMode.simulated_flagsmith + countsByMode.local_preview;

  const handleConfirmReset = async () => {
    setConfirmOpen(false);
    await onResetRecorded();
    onNotify('Recorded Telemetry Cleared', 'All locally logged experiment events were reset.', 'info');
  };

  return (
    <div className="space-y-8">
      <ConfirmDialog
        open={confirmOpen}
        title="Clear recorded experiment events?"
        description="This removes locally persisted exposure, start, completion, and abandonment events from the dashboard log. Events already flushed to Flagsmith Cloud are unaffected."
        confirmLabel="Clear Recorded Data"
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmOpen(false)}
      />

      {/* Header + Dataset Source Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700 mb-1">
            Experimentation Command Center
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Dashboard Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Monitor live checkout experiments, conversion trends, and visitor activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start lg:self-auto">
          <button
            type="button"
            onClick={() => onChangeScope('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              dataScope === 'all'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Recorded ({recordedTotal})
          </button>
          <button
            type="button"
            onClick={() => onChangeScope('live')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              dataScope === 'live'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Live Customer ({countsByMode.flagsmith})
          </button>
          <button
            type="button"
            onClick={() => onChangeScope('simulated')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              dataScope === 'simulated'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Simulated Traffic ({countsByMode.simulated_flagsmith})
          </button>
          <button
            type="button"
            onClick={() => onChangeScope('sample_benchmark')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              dataScope === 'sample_benchmark'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sample Dataset
          </button>
        </div>
      </div>

      {dataScope === 'sample_benchmark' && (
        <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-indigo-900">
          <span>
            Viewing the explicitly labelled <strong>Sample Dataset</strong> (240 sample visitors). Switch to Live Customer or Simulated Traffic to view real recorded events.
          </span>
          <button
            type="button"
            onClick={() => onChangeScope('all')}
            className="font-medium underline hover:no-underline shrink-0 self-start sm:self-auto cursor-pointer"
          >
            Return to Recorded Traffic
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Total Visitors Exposed</p>
          <p className="font-display text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {isLoading ? '—' : summary.totalExposures}
          </p>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            Standard: {summary.standard.exposures} · Compact: {summary.compact.exposures}
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Checkout Starts</p>
          <p className="font-display text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {isLoading ? '—' : summary.totalStarts}
          </p>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            Abandoned: {summary.totalAbandonments}
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Completed Checkouts</p>
          <p className="font-display text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {isLoading ? '—' : summary.totalCompletions}
          </p>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            Metric: <span className="font-mono text-slate-700">checkout_completed</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Overall Conversion Rate</p>
          <p className="font-display text-3xl font-bold font-mono tabular-nums text-indigo-700 mt-2">
            {isLoading ? '—' : `${summary.overallConversionRate.toFixed(1)}%`}
          </p>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            Active Experiments: 1 · {flagsmithConnected ? 'Flagsmith Live' : 'Setup Pending'}
          </p>
        </div>
      </div>

      {/* Conversion Trend + Variant Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Conversion Trend
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Completed checkouts across time intervals
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              Full Analytics →
            </button>
          </div>

          {summary.timeline.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
              Collecting experiment data — complete checkouts to visualize trends.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.timeline} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    name="Standard Completions"
                    dataKey="standardCompletions"
                    stroke="#64748B"
                    fill="#E2E8F0"
                    fillOpacity={0.45}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    name="Compact Completions"
                    dataKey="compactCompletions"
                    stroke="#4F46E5"
                    fill="#C7D2FE"
                    fillOpacity={0.45}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Variant Comparison + Quick Actions */}
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Variant Comparison
              </h2>
              <span className="text-xs text-slate-500">
                {flagsmithConnected ? 'Flagsmith Active' : 'Pending Key'}
              </span>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-900">Variant A — Standard (6 fields + Account)</p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {summary.standard.completions} / {summary.standard.exposures} exposed
                  </p>
                </div>
                <span className="font-mono text-base font-bold tabular-nums text-slate-900">
                  {summary.standard.completionRate.toFixed(1)}%
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200/80 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-900">Variant B — Compact (3 fields · Guest)</p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {summary.compact.completions} / {summary.compact.exposures} exposed
                  </p>
                </div>
                <span className="font-mono text-base font-bold tabular-nums text-indigo-700">
                  {summary.compact.completionRate.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('checkout')}
              className="px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              Checkout Preview <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('lab')}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Simulate Traffic
            </button>
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              AI Insights
            </button>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Activity
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exposure, start, completion, and abandonment events
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter events or visitor…"
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 w-48"
              />
            </div>

            {dataScope !== 'sample_benchmark' && summary.recentEvents.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 border border-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear Data
              </button>
            )}
          </div>
        </div>

        {isEmpty ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">
              No recorded experiment events in this scope yet.
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Visit Checkout Preview to evaluate the Flagsmith experiment flag and place a demo order,
              or switch to Sample Dataset to explore the charts.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('checkout')}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                Open Checkout Preview
              </button>
              <button
                type="button"
                onClick={() => onChangeScope('sample_benchmark')}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Load Sample Dataset
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 text-xs text-slate-500 bg-slate-50/60">
                  <th className="py-3 px-6 font-medium">Event</th>
                  <th className="py-3 px-4 font-medium">Variant</th>
                  <th className="py-3 px-4 font-medium">Visitor UUID</th>
                  <th className="py-3 px-4 font-medium">Traffic Source</th>
                  <th className="py-3 px-6 font-medium text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvents.slice(0, 15).map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-6 font-mono text-xs text-slate-900">
                      {ev.eventType}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {ev.variant === 'compact' ? 'Variant B (Compact)' : 'Variant A (Standard)'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">
                      {ev.visitorId.slice(0, 14)}…
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {dataScope === 'sample_benchmark'
                        ? 'Sample Dataset'
                        : ev.mode === 'simulated_flagsmith'
                        ? 'Simulated Traffic (Flagsmith SDK)'
                        : ev.mode === 'flagsmith'
                        ? 'Live Customer (Flagsmith SDK)'
                        : 'UI Inspection'}
                    </td>
                    <td className="py-3 px-6 font-mono text-xs tabular-nums text-slate-500 text-right">
                      {new Date(ev.timestamp).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
