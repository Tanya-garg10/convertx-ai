import React, { useState } from 'react';
import { useFlags } from '@flagsmith/flagsmith/react';
import type { IFlagsmithFeature } from '@flagsmith/flagsmith/types';
import { AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { FLAG_KEYS, isFeatureFlagEnabled } from '../lib/flagsConfig';
import type { AIInsightResult, AnalyticsSummary, DataScope } from '../types/experiment';

interface AIInsightsPanelProps {
  summary: AnalyticsSummary;
  dataScope: DataScope;
  onChangeScope: (scope: DataScope) => void;
  geminiConfigured: boolean;
}

const SCOPE_LABELS: Record<DataScope, string> = {
  all: 'All Recorded Traffic',
  live: 'Live Customer Traffic (Flagsmith SDK)',
  simulated: 'Simulated Flagsmith Traffic',
  sample_benchmark: 'Sample Benchmark Dataset',
};

export const AIInsightsPanel: React.FC<AIInsightsPanelProps> = ({
  summary,
  dataScope,
  onChangeScope,
  geminiConfigured,
}) => {
  const [insight, setInsight] = useState<AIInsightResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // ai_insights_enabled — real Flagsmith release flag gating Gemini analysis
  const featureFlags = useFlags([FLAG_KEYS.AI_INSIGHTS_ENABLED]) as unknown as Record<
    string,
    IFlagsmithFeature
  >;
  const aiInsightsEnabled = isFeatureFlagEnabled(featureFlags[FLAG_KEYS.AI_INSIGHTS_ENABLED]);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary,
          datasetScope: SCOPE_LABELS[dataScope],
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.message || 'Unable to generate AI insights at this time.');
        setIsAnalyzing(false);
        return;
      }

      setInsight(data as AIInsightResult);
    } catch {
      setErrorMsg('Network error while contacting the server-side Gemini insights endpoint.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700 mb-1">
            Server-Side Gemini Analysis
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            AI Insights
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Structured analysis of conversion deltas, checkout friction, and next experiment hypotheses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                dataScope === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Recorded Traffic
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
              Sample Benchmark
            </button>
          </div>

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={isAnalyzing || !geminiConfigured || !aiInsightsEnabled}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {isAnalyzing ? 'Analyzing Experiment Data…' : 'Analyze Current Dataset'}
          </button>
        </div>
      </div>

      {/* Feature flag gate: ai_insights_enabled */}
      {!aiInsightsEnabled && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              AI Insights Disabled by Feature Flag
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              The Flagsmith flag <span className="font-mono text-xs">ai_insights_enabled</span> is
              currently disabled for this visitor. Enable it in Flagsmith to allow Gemini analysis.
            </p>
          </div>
        </div>
      )}

      {/* Gemini Availability Banner */}
      {!geminiConfigured && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-6 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Gemini AI Insights Unavailable
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              <span className="font-mono text-xs text-slate-900">GEMINI_API_KEY</span> is not
              configured on the server. Add your key in Settings → Secrets or{' '}
              <span className="font-mono text-xs text-slate-900">.env.local</span> to run real
              Gemini analysis. ConvertX AI never fabricates simulated AI responses when the key is missing.
            </p>
          </div>
        </div>
      )}

      {/* Current Dataset Snapshot Being Analyzed */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Dataset Input Snapshot · {SCOPE_LABELS[dataScope]}
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            Total Exposures: {summary.totalExposures} · Completions: {summary.totalCompletions}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 text-xs">
          <div>
            <p className="text-slate-500">Variant A (6 Fields)</p>
            <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-1">
              {summary.standard.completions}/{summary.standard.exposures} ({summary.standard.completionRate}%)
            </p>
          </div>
          <div>
            <p className="text-slate-500">Variant B (3 Fields)</p>
            <p className="font-mono tabular-nums text-sm font-semibold text-indigo-700 mt-1">
              {summary.compact.completions}/{summary.compact.exposures} ({summary.compact.completionRate}%)
            </p>
          </div>
          <div>
            <p className="text-slate-500">Total Starts</p>
            <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-1">
              {summary.totalStarts}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Total Abandoned</p>
            <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-1">
              {summary.totalAbandonments}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Analysis Output */}
      {insight ? (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-indigo-600" />
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Experiment Analysis Report
                </h3>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>Scope: {insight.datasetScope}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Data Sufficiency:{' '}
                  <strong className="text-slate-900 capitalize">
                    {insight.dataSufficiencyStatus}
                  </strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 space-y-2">
                <p className="text-xs font-medium text-slate-500">Experiment Summary</p>
                <p className="text-sm text-slate-700 leading-relaxed">{insight.experimentSummary}</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                <p className="text-xs text-slate-500">Supported Leading Variant</p>
                <p className="font-display text-base font-bold text-slate-900 mt-1">
                  {insight.betterPerformingVariant === 'compact'
                    ? 'Variant B — Compact (3 Fields)'
                    : insight.betterPerformingVariant === 'standard'
                    ? 'Variant A — Standard (6 Fields)'
                    : 'Insufficient Data to Declare Winner'}
                </p>
                <p className="text-xs text-slate-600 mt-2">{insight.conversionDifferences}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-3">
              <h4 className="font-display text-base font-semibold text-slate-900">
                Potential Checkout Friction Reasons
              </h4>
              <ul className="space-y-2.5 text-sm text-slate-600">
                {insight.potentialFrictionReasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-slate-400 mt-0.5">0{idx + 1}</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-3">
              <h4 className="font-display text-base font-semibold text-slate-900">
                Optimization Recommendations
              </h4>
              <ul className="space-y-2.5 text-sm text-slate-600">
                {insight.optimizationRecommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-indigo-600 mt-0.5">0{idx + 1}</span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-white border border-indigo-200 rounded-2xl p-6">
            <p className="text-xs font-medium text-indigo-700 mb-1">Suggested Next Experiment</p>
            <p className="text-sm text-slate-800 leading-relaxed">{insight.suggestedNextExperiment}</p>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">
            Ready to analyze {SCOPE_LABELS[dataScope]}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click &ldquo;Analyze Current Dataset&rdquo; to evaluate observed checkout conversions
            through the server-side Gemini route. If sample size is low, AI will report a data
            collection message rather than inventing a winner.
          </p>
        </div>
      )}
    </div>
  );
};
