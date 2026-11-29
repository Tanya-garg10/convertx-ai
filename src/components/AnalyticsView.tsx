import React from 'react';
import { useFlags } from '@flagsmith/flagsmith/react';
import type { IFlagsmithFeature } from '@flagsmith/flagsmith/types';
import { HelpCircle } from 'lucide-react';
import { FLAG_KEYS, isFeatureFlagEnabled } from '../lib/flagsConfig';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary, DataScope } from '../types/experiment';
import type { AppRoute } from './LandingPage';

interface AnalyticsViewProps {
  summary: AnalyticsSummary;
  dataScope: DataScope;
  onChangeScope: (scope: DataScope) => void;
  countsByMode: { flagsmith: number; simulated_flagsmith: number; local_preview: number };
  onNavigate: (route: AppRoute) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  summary,
  dataScope,
  onChangeScope,
  countsByMode,
  onNavigate,
}) => {
  const conversionRateComparisonData = [
    {
      name: 'Variant A (Standard · 6 Fields)',
      completionRate: summary.standard.completionRate,
      startToCompleteRate: summary.standard.startToCompleteRate,
    },
    {
      name: 'Variant B (Compact · 3 Fields)',
      completionRate: summary.compact.completionRate,
      startToCompleteRate: summary.compact.startToCompleteRate,
    },
  ];

  const completedVsAbandonedData = [
    {
      variant: 'Variant A (Standard)',
      Completed: summary.standard.completions,
      Abandoned: summary.standard.abandonments,
    },
    {
      variant: 'Variant B (Compact)',
      Completed: summary.compact.completions,
      Abandoned: summary.compact.abandonments,
    },
  ];

  const variantPerformanceData = [
    {
      stage: 'Exposed',
      'Variant A (Standard)': summary.standard.exposures,
      'Variant B (Compact)': summary.compact.exposures,
    },
    {
      stage: 'Started',
      'Variant A (Standard)': summary.standard.starts,
      'Variant B (Compact)': summary.compact.starts,
    },
    {
      stage: 'Completed',
      'Variant A (Standard)': summary.standard.completions,
      'Variant B (Compact)': summary.compact.completions,
    },
  ];

  const hasData = summary.totalExposures > 0 || summary.totalStarts > 0;
  const recordedTotal =
    countsByMode.flagsmith + countsByMode.simulated_flagsmith + countsByMode.local_preview;

  const statisticalStatus =
    summary.standard.exposures >= 30 && summary.compact.exposures >= 30
      ? 'Experiment Active — Check Flagsmith Warehouse for Significance'
      : 'Collecting experiment data';

  // advanced_analytics_enabled — gates the advanced funnel/abandonment charts
  const featureFlags = useFlags([FLAG_KEYS.ADVANCED_ANALYTICS_ENABLED]) as unknown as Record<
    string,
    IFlagsmithFeature
  >;
  const advancedAnalyticsEnabled = isFeatureFlagEnabled(
    featureFlags[FLAG_KEYS.ADVANCED_ANALYTICS_ENABLED]
  );

  return (
    <div className="space-y-8">
      {/* Header + Scope */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700 mb-1">
            Variant Performance & Experiment Results
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Analytics & Results
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Conversion comparisons, visitor trends, and completion vs abandonment telemetry.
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
            Simulated ({countsByMode.simulated_flagsmith})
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

      {/* Statistical Status & Win Probability Strip (No Fake Win Probability) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 inline-flex items-center gap-1.5">
              Win Probability (Flagsmith)
              <span title="Win probability is only displayed when returned directly by Flagsmith Warehouse statistical analysis. Never fabricated client-side.">
                <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </p>
            <p className="font-display text-lg font-bold text-slate-900 mt-1">
              {summary.winProbability !== null
                ? `${summary.winProbability.toFixed(1)}%`
                : 'Collecting experiment data'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Calculated by Flagsmith Warehouse once sufficient exposures & conversions arrive.
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Statistical Status</p>
          <p className="font-display text-lg font-bold text-slate-900 mt-1">
            {statisticalStatus}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Exposed — Variant A: {summary.standard.exposures} · Variant B: {summary.compact.exposures}
          </p>
        </div>
      </div>

      {/* Variant Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Control · 6 Fields + Account</p>
              <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                Variant A — Standard
              </h2>
            </div>
            <span className="font-display text-2xl font-bold font-mono tabular-nums text-slate-900">
              {summary.standard.completionRate.toFixed(1)}%
            </span>
          </div>
          <div className="grid grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
            <div>
              <p className="text-slate-500">Exposed</p>
              <p className="font-mono tabular-nums font-semibold text-slate-900 text-sm mt-1">
                {summary.standard.exposures}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Started</p>
              <p className="font-mono tabular-nums font-semibold text-slate-900 text-sm mt-1">
                {summary.standard.starts}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Completed</p>
              <p className="font-mono tabular-nums font-semibold text-emerald-700 text-sm mt-1">
                {summary.standard.completions}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Abandoned</p>
              <p className="font-mono tabular-nums font-semibold text-rose-700 text-sm mt-1">
                {summary.standard.abandonments}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-indigo-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-indigo-700">Variation · 3 Fields · Guest</p>
              <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                Variant B — Compact
              </h2>
            </div>
            <span className="font-display text-2xl font-bold font-mono tabular-nums text-indigo-700">
              {summary.compact.completionRate.toFixed(1)}%
            </span>
          </div>
          <div className="grid grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
            <div>
              <p className="text-slate-500">Exposed</p>
              <p className="font-mono tabular-nums font-semibold text-slate-900 text-sm mt-1">
                {summary.compact.exposures}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Started</p>
              <p className="font-mono tabular-nums font-semibold text-slate-900 text-sm mt-1">
                {summary.compact.starts}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Completed</p>
              <p className="font-mono tabular-nums font-semibold text-emerald-700 text-sm mt-1">
                {summary.compact.completions}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Abandoned</p>
              <p className="font-mono tabular-nums font-semibold text-rose-700 text-sm mt-1">
                {summary.compact.abandonments}
              </p>
            </div>
          </div>
        </div>
      </div>

      {!hasData ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">
            Collecting experiment data
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            No events recorded in this scope yet. Complete checkouts in Checkout Preview, run simulated
            Flagsmith visitors in Experiment Lab, or switch to the Sample Dataset.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('checkout')}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              Go to Checkout Preview
            </button>
            <button
              type="button"
              onClick={() => onChangeScope('sample_benchmark')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              View Sample Dataset
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Conversion Rate Comparison */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
            <div className="mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                1. Conversion Rate Comparison (%)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Exposure-to-completion vs start-to-completion rate
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={conversionRateComparisonData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis unit="%" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar name="Overall Completion %" dataKey="completionRate" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                  <Bar name="Start-to-Complete %" dataKey="startToCompleteRate" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. Visitors Over Time */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
            <div className="mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                2. Visitors Over Time
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Exposures distributed across Standard and Compact flows
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.timeline} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    name="Standard Exposures"
                    dataKey="standardExposures"
                    stroke="#64748B"
                    fill="#E2E8F0"
                    fillOpacity={0.5}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    name="Compact Exposures"
                    dataKey="compactExposures"
                    stroke="#4F46E5"
                    fill="#C7D2FE"
                    fillOpacity={0.5}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 3. Completed vs Abandoned Checkouts (advanced_analytics_enabled) */}
          {advancedAnalyticsEnabled && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
            <div className="mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                3. Completed vs Abandoned Checkouts
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Order completions compared against drop-offs per variant
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={completedVsAbandonedData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="variant" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Completed" fill="#16A34A" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Abandoned" fill="#DC2626" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          )}

          {/* 4. Variant-Wise Performance (advanced_analytics_enabled) */}
          {advancedAnalyticsEnabled && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
            <div className="mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                4. Variant-Wise Funnel Performance
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Exposed, started, and completed volume side by side
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={variantPerformanceData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Variant A (Standard)" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Variant B (Compact)" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          )}

          {!advancedAnalyticsEnabled && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-6 flex items-center justify-center text-center">
              <p className="text-xs text-slate-500 max-w-xs">
                Advanced analytics charts are disabled by the Flagsmith flag{' '}
                <span className="font-mono">advanced_analytics_enabled</span>.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
