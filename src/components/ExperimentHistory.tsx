import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { AnalyticsSummary } from '../types/experiment';
import type { AppRoute } from './LandingPage';

interface ExperimentHistoryProps {
  summary: AnalyticsSummary;
  flagsmithConnected: boolean;
  onNavigate: (route: AppRoute) => void;
}

export const ExperimentHistory: React.FC<ExperimentHistoryProps> = ({
  summary,
  flagsmithConnected,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const activeResults =
    summary.totalExposures > 0
      ? `${summary.totalExposures} exposed · A: ${summary.standard.completionRate}% vs B: ${summary.compact.completionRate}%`
      : 'Collecting experiment data';

  const activeRecommendation =
    summary.totalCompletions >= 5 && summary.compact.completionRate > summary.standard.completionRate
      ? 'Directional signal favors 3-field guest checkout; continue monitoring Flagsmith Warehouse significance.'
      : 'Continue routing visitors across 50/50 split until Flagsmith statistical threshold is reached.';

  const records = [
    {
      id: 'EXP-2026-01',
      name: 'Checkout Friction Optimization',
      flag: 'checkout_layout',
      status: flagsmithConnected ? 'Running (Flagsmith)' : 'Configured (Pending Key)',
      variations: 'control/standard (6 fields + account) vs compact (3 fields · guest)',
      dates: 'Nov 28, 2026 – Active',
      hypothesis:
        'A simplified three-field guest checkout will achieve a higher checkout completion rate than a traditional six-field account-based checkout.',
      results: activeResults,
      recommendation: activeRecommendation,
      isCurrent: true,
    },
    {
      id: 'EXP-2026-02',
      name: 'Inline Delivery Date Estimate',
      flag: 'checkout_delivery_eta',
      status: 'Planned',
      variations: 'standard summary vs explicit delivery window badge',
      dates: 'Queued after EXP-2026-01',
      hypothesis:
        'Showing a concrete 2-day delivery date next to the Everyday Sneakers order summary reduces abandonment.',
      results: 'Not started',
      recommendation: 'Test once Checkout Friction Optimization concludes.',
      isCurrent: false,
    },
    {
      id: 'EXP-2026-03',
      name: 'UPI & Express Wallet Ordering',
      flag: 'checkout_payment_order',
      status: 'Planned',
      variations: 'standard method list vs UPI-first express ordering',
      dates: 'Queued',
      hypothesis:
        'Prioritizing one-tap UPI payment above card fields improves mobile checkout starts.',
      results: 'Not started',
      recommendation: 'Scoped for mobile checkout optimization cycle.',
      isCurrent: false,
    },
  ];

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.hypothesis.toLowerCase().includes(q) ||
        r.flag.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
    );
  }, [searchQuery, records]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700 mb-1">
            Experiment Registry & Roadmap
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Experiment History
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Active checkout experiment records, variations tested, results, and recommendations.
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search experiments…"
            className="pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 w-56"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 text-xs text-slate-500 bg-slate-50/60">
                <th className="py-3.5 px-6 font-medium">Experiment & Dates</th>
                <th className="py-3.5 px-4 font-medium">Hypothesis & Variations</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium">Results & Recommendation</th>
                <th className="py-3.5 px-6 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors align-top">
                  <td className="py-4 px-6">
                    <p className="font-medium text-slate-900">{rec.name}</p>
                    <p className="font-mono text-xs text-slate-400 mt-0.5">{rec.id} · {rec.flag}</p>
                    <p className="text-xs text-slate-500 mt-1">{rec.dates}</p>
                  </td>
                  <td className="py-4 px-4 text-xs text-slate-600 max-w-sm space-y-1.5">
                    <p className="text-slate-800">{rec.hypothesis}</p>
                    <p className="font-mono text-[11px] text-slate-500">{rec.variations}</p>
                  </td>
                  <td className="py-4 px-4 text-xs whitespace-nowrap">
                    <span className={rec.isCurrent ? 'font-medium text-emerald-700' : 'text-slate-500'}>
                      {rec.status}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-xs text-slate-600 max-w-sm space-y-1.5">
                    <p className="font-medium text-slate-800 tabular-nums">{rec.results}</p>
                    <p className="text-slate-500">{rec.recommendation}</p>
                  </td>
                  <td className="py-4 px-6 text-right whitespace-nowrap">
                    {rec.isCurrent ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('checkout')}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                      >
                        Open Preview →
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Queued</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
