import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useFlags, useFlagsmith, useFlagsmithLoading } from '@flagsmith/flagsmith/react';
import type { IFlagsmithFeature } from '@flagsmith/flagsmith/types';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Code2,
  Database,
  Flag,
  FlaskConical,
  Layers,
  PlugZap,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import {
  FEATURE_FLAG_CATALOG,
  FLAG_KEYS,
  TRAIT_KEYS,
  VisitorTraits,
  getStoredVisitorTraits,
  isFeatureFlagEnabled,
  parseCheckoutUiConfig,
  saveVisitorTraits,
  syncVisitorTraitsToFlagsmith,
  CHECKOUT_UI_CONFIG_DEFAULTS,
} from '../lib/flagsConfig';
import { FLAG_KEY, PRIMARY_METRIC_EVENT } from '../lib/flagsmithClient';
import type {
  AnalyticsSummary,
  ClientConfig,
  DataScope,
  FlagsmithManagementReport,
} from '../types/experiment';
import type { AppRoute } from './LandingPage';

interface IntegrationCenterProps {
  config: ClientConfig;
  flagsmithConnected: boolean;
  flagsmithError: string | null;
  visitorId: string;
  summary: AnalyticsSummary;
  countsByMode: { flagsmith: number; simulated_flagsmith: number; local_preview: number };
  dataScope: DataScope;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

const ALL_FLAG_KEYS = FEATURE_FLAG_CATALOG.map((f) => f.key);

const DOCUMENTED_SEGMENTS = [
  {
    name: 'New Customers',
    rule: `${TRAIT_KEYS.CUSTOMER_TYPE} = "new"`,
    targeting: 'Standard welcome messaging (default experience).',
  },
  {
    name: 'Returning Customers',
    rule: `${TRAIT_KEYS.CUSTOMER_TYPE} = "returning"`,
    targeting: `Segment override on ${FLAG_KEYS.RETURNING_CUSTOMER_BANNER_ENABLED} → enabled.`,
  },
  {
    name: 'Internal QA Users',
    rule: `${TRAIT_KEYS.IS_INTERNAL_TESTER} = true`,
    targeting: `Segment override on ${FLAG_KEYS.CHECKOUT_PREVIEW_ENABLED} / ${FLAG_KEYS.DEMO_TRAFFIC_SIMULATOR_ENABLED} → enabled for QA.`,
  },
];

function flagDisplayValue(flag: IFlagsmithFeature | undefined): string {
  if (!flag) return 'not evaluated';
  if (flag.value === undefined || flag.value === null) {
    return flag.enabled ? 'enabled' : 'disabled';
  }
  const v = typeof flag.value === 'string' ? flag.value : JSON.stringify(flag.value);
  return v.length > 48 ? `${v.slice(0, 48)}…` : v;
}

function parseRemoteConfigFlag(flag: IFlagsmithFeature | undefined) {
  let raw: unknown = flag?.value;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }
  return { parsed: parseCheckoutUiConfig(raw), raw };
}

export const IntegrationCenter: React.FC<IntegrationCenterProps> = ({
  config,
  flagsmithConnected,
  flagsmithError,
  visitorId,
  summary,
  countsByMode,
  dataScope,
  onNavigate,
  onNotify,
}) => {
  const flagsmith = useFlagsmith();
  const loadingState = useFlagsmithLoading();
  const flags = useFlags(ALL_FLAG_KEYS) as unknown as Record<string, IFlagsmithFeature>;

  const [mgmtReport, setMgmtReport] = useState<FlagsmithManagementReport | null>(null);
  const [mgmtLoading, setMgmtLoading] = useState(false);
  const [traits, setTraits] = useState<VisitorTraits>(() => getStoredVisitorTraits());
  const [traitsSaving, setTraitsSaving] = useState(false);

  const flagsLoading = flagsmithConnected && Boolean(loadingState?.isFetching || loadingState?.isLoading);

  const fetchManagement = useCallback(async () => {
    setMgmtLoading(true);
    try {
      const res = await fetch('/api/flagsmith/management');
      const data = (await res.json()) as FlagsmithManagementReport;
      setMgmtReport(data);
    } catch {
      setMgmtReport({ configured: false, ok: false, errors: { request: 'Network error' } });
    } finally {
      setMgmtLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchManagement();
  }, [fetchManagement]);

  const remoteConfig = useMemo(() => parseRemoteConfigFlag(flags[FLAG_KEYS.CHECKOUT_UI_CONFIG]), [flags]);

  const eventCounts = useMemo(() => {
    const counts: Record<string, number> = {
      exposure: 0,
      checkout_started: 0,
      checkout_completed: 0,
      checkout_abandoned: 0,
    };
    for (const ev of summary.recentEvents) {
      counts[ev.eventType] = (counts[ev.eventType] ?? 0) + 1;
    }
    return counts;
  }, [summary.recentEvents]);

  const handleSaveTraits = async () => {
    setTraitsSaving(true);
    saveVisitorTraits(traits);
    const synced = await syncVisitorTraitsToFlagsmith(flagsmith, traits);
    setTraitsSaving(false);
    onNotify(
      synced ? 'Visitor Traits Synced to Flagsmith' : 'Traits Saved Locally',
      synced
        ? 'Flagsmith re-evaluated segments with the updated traits.'
        : 'Flagsmith SDK not connected — traits stored locally only.',
      synced ? 'success' : 'warning'
    );
  };

  const management = config.flagsmithManagement;
  const mgmt = mgmtReport;

  const sectionTitle = (icon: React.ReactNode, title: string, subtitle: string) => (
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
        {icon}
      </div>
      <div>
        <h2 className="font-display text-base font-bold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700 mb-1">
            Flagsmith SDK · Flags API · Management API · Segments · Remote Config
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Flagsmith Integration Center
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Live status of every Flagsmith capability wired into ConvertX AI.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchManagement()}
          disabled={mgmtLoading}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${mgmtLoading ? 'animate-spin' : ''}`} />
          Recheck APIs
        </button>
      </div>

      {/* A. Overview */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
        {sectionTitle(
          <PlugZap className="w-4.5 h-4.5" />,
          'A. Integration Overview',
          'Connection status across SDK, flags, experiment, segments, remote config and APIs.'
        )}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
          {[
            {
              label: 'SDK Connection',
              ok: flagsmithConnected,
              detail: flagsmithConnected ? 'Initialised' : 'Offline',
            },
            {
              label: 'Environment',
              ok: Boolean(config.flagsmithEnvironmentKey),
              detail: config.flagsmithEnvironmentKey ? 'Key set' : 'Key missing',
            },
            {
              label: 'Active Experiment',
              ok: flagsmithConnected,
              detail: FLAG_KEY,
            },
            {
              label: 'Feature Flags',
              ok: flagsmithConnected && !flagsLoading,
              detail: `${ALL_FLAG_KEYS.length} registered`,
            },
            {
              label: 'Event Tracking',
              ok: flagsmithConnected && flagsmith.eventsEnabled,
              detail: flagsmith.eventsEnabled ? 'enableEvents' : 'disabled',
            },
            {
              label: 'Remote Config',
              ok: Boolean(flags[FLAG_KEYS.CHECKOUT_UI_CONFIG]),
              detail: flags[FLAG_KEYS.CHECKOUT_UI_CONFIG] ? 'Loaded' : 'Using defaults',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-1"
            >
              <div className="flex items-center gap-1.5">
                {item.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                )}
                <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
              </div>
              <p className="text-xs font-mono text-slate-900 truncate" title={item.detail}>
                {item.detail}
              </p>
            </div>
          ))}
        </div>
        {flagsmithError && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {flagsmithError}
          </p>
        )}
      </div>

      {/* B. Feature Flags */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
        {sectionTitle(
          <Flag className="w-4.5 h-4.5" />,
          'B. Feature Flags',
          'Every flag below is evaluated live by the Flagsmith SDK — values shown come from Flagsmith, not local constants.'
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2 pr-4 font-medium">Flag</th>
                <th className="py-2 pr-4 font-medium">Kind</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium">Value</th>
                <th className="py-2 font-medium">Application Usage</th>
              </tr>
            </thead>
            <tbody>
              {FEATURE_FLAG_CATALOG.map((desc) => {
                const flag = flags[desc.key];
                const enabled = isFeatureFlagEnabled(flag);
                return (
                  <tr key={desc.key} className="border-b border-slate-50 align-top">
                    <td className="py-2.5 pr-4">
                      <p className="font-mono font-semibold text-slate-900">{desc.key}</p>
                      <p className="text-slate-500 mt-0.5">{desc.label}</p>
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono">
                        {desc.kind}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">
                      {flag ? (
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            enabled ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {enabled ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5" />
                          )}
                          {enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      ) : (
                        <span className="text-slate-400">{flagsLoading ? 'Loading…' : 'Not found'}</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-700 max-w-[180px] truncate">
                      {flag ? flagDisplayValue(flag) : '—'}
                    </td>
                    <td className="py-2.5 text-slate-500">{desc.usage}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* C. Experimentation */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
        {sectionTitle(
          <FlaskConical className="w-4.5 h-4.5" />,
          'C. Experimentation — Checkout Friction Optimization',
          'Primary A/B experiment powered by Flagsmith Experimentation (multivariate flag + warehouse metric).'
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <p className="text-slate-500">Flag</p>
            <p className="font-mono font-semibold text-slate-900 mt-1">{FLAG_KEY}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <p className="text-slate-500">Split</p>
            <p className="font-semibold text-slate-900 mt-1 tabular-nums">50 / 50</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <p className="text-slate-500">Primary Metric</p>
            <p className="font-mono font-semibold text-indigo-700 mt-1">{PRIMARY_METRIC_EVENT}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <p className="text-slate-500">Local Exposure→Conv.</p>
            <p className="font-mono font-semibold text-slate-900 mt-1 tabular-nums">
              A {summary.standard.completionRate}% · B {summary.compact.completionRate}%
            </p>
          </div>
        </div>

        {/* Management API experiment results (only when org credentials configured) */}
        {mgmt?.configured && Array.isArray(mgmt.experiments) && mgmt.experiments.length > 0 ? (
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <p className="text-xs font-medium text-slate-700">Experiment(s) reported by Management API:</p>
            {(mgmt.experiments as Array<Record<string, unknown>>).map((exp, i) => (
              <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                <p className="font-semibold text-slate-900">{String(exp.name ?? `Experiment ${i + 1}`)}</p>
                <p className="text-slate-500">
                  Status: <span className="font-mono">{String(exp.status ?? 'unknown')}</span>
                  {' · '}Flag: <span className="font-mono">{String(exp.feature ?? '—')}</span>
                </p>
              </div>
            ))}
            {mgmt.experimentResults ? (
              <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-48">
                {JSON.stringify(mgmt.experimentResults, null, 2)}
              </pre>
            ) : (
              <p className="text-xs text-slate-500">
                No warehouse-backed results returned yet — connect a Warehouse and start the experiment
                in Flagsmith, then recheck.{' '}
                <a
                  href="https://docs.flagsmith.com/experimentation/run-an-experiment"
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-600 hover:underline"
                >
                  Docs
                </a>
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            Configure <span className="font-mono">FLAGSMITH_ORG_API_TOKEN</span>,{' '}
            <span className="font-mono">FLAGSMITH_PROJECT_ID</span> and{' '}
            <span className="font-mono">FLAGSMITH_ENVIRONMENT_ID</span> in <span className="font-mono">.env.local</span>{' '}
            to pull live experiment status/results via the Management API. Experiment results require a
            connected Flagsmith Warehouse.
          </p>
        )}
      </div>

      {/* D. Segment Targeting */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
        {sectionTitle(
          <Users className="w-4.5 h-4.5" />,
          'D. Segment Targeting & Visitor Traits',
          'Identity traits are pushed via flagsmith.setTraits(); create the segments below in Flagsmith to activate overrides.'
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DOCUMENTED_SEGMENTS.map((seg) => (
            <div key={seg.name} className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-1.5">
              <p className="text-xs font-semibold text-slate-900">{seg.name}</p>
              <p className="font-mono text-[11px] text-indigo-700">{seg.rule}</p>
              <p className="text-[11px] text-slate-500">{seg.targeting}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-400">
          Segment membership is evaluated server-side by Flagsmith and is not directly readable via the
          client SDK. Trait values below are sent with every identify()/setTraits() call.
        </p>

        {/* Trait editor — real SDK targeting inputs */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <p className="text-xs font-medium text-slate-700">Active Visitor Traits (visitor {visitorId.slice(0, 8)}…)</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-600 mb-1" htmlFor="trait-customer-type">
                customer_type
              </label>
              <select
                id="trait-customer-type"
                value={traits.customer_type}
                onChange={(e) =>
                  setTraits((t) => ({ ...t, customer_type: e.target.value as 'new' | 'returning' }))
                }
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
              >
                <option value="new">new</option>
                <option value="returning">returning</option>
              </select>
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={traits.is_internal_tester}
                  onChange={(e) => setTraits((t) => ({ ...t, is_internal_tester: e.target.checked }))}
                  className="rounded border-slate-300 text-indigo-600"
                />
                is_internal_tester
              </label>
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1" htmlFor="trait-order-count">
                order_count
              </label>
              <input
                id="trait-order-count"
                type="number"
                min={0}
                value={traits.order_count}
                onChange={(e) =>
                  setTraits((t) => ({ ...t, order_count: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <p className="font-medium text-slate-600 mb-1">device_type</p>
              <p className="px-2.5 py-1.5 font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg">
                {traits.device_type} (auto)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSaveTraits()}
            disabled={traitsSaving || !flagsmithConnected}
            className="px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Users className="w-3.5 h-3.5" />
            {traitsSaving ? 'Syncing…' : 'Save & Sync Traits to Flagsmith'}
          </button>
        </div>
      </div>

      {/* E. Remote Configuration */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
        {sectionTitle(
          <SlidersHorizontal className="w-4.5 h-4.5" />,
          'E. Remote Configuration — checkout_ui_config',
          'JSON remote config consumed by the checkout UI via flagsmith.getValue(); safe defaults applied per field.'
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-medium text-slate-600 mb-1.5">Active values (Flagsmith → UI)</p>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5 font-mono">
              {Object.entries(remoteConfig.parsed).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <span className="text-slate-500">{k}</span>
                  <span className="text-slate-900 text-right">{String(v)}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600 mb-1.5">Raw Flagsmith value</p>
            <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-56">
              {remoteConfig.raw !== undefined && remoteConfig.raw !== null
                ? typeof remoteConfig.raw === 'string'
                  ? remoteConfig.raw
                  : JSON.stringify(remoteConfig.raw, null, 2)
                : JSON.stringify(CHECKOUT_UI_CONFIG_DEFAULTS, null, 2)}
            </pre>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Defaults shown when the flag is missing — remote config never alters the experiment's form fields.
            </p>
          </div>
        </div>
      </div>

      {/* F. API Integration */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
        {sectionTitle(
          <Code2 className="w-4.5 h-4.5" />,
          'F. API Integration',
          'Public Flags API (SDK) vs Private Management API (server-side org token — never exposed to the browser).'
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-900">Public Flags API</p>
              <span className={`inline-flex items-center gap-1 font-medium ${flagsmithConnected ? 'text-emerald-700' : 'text-amber-700'}`}>
                {flagsmithConnected ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                {flagsmithConnected ? 'SDK Connected' : 'Not Connected'}
              </span>
            </div>
            <p className="text-slate-500">
              <span className="font-mono">edge.api.flagsmith.com/api/v1/flags/</span> via{' '}
              <span className="font-mono">@flagsmith/flagsmith</span> using the client-side environment key.
            </p>
            <p className="text-slate-400">Proxy: GET /api/flagsmith/flags</p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-900">Management API</p>
              <span className={`inline-flex items-center gap-1 font-medium ${mgmt?.configured && mgmt?.ok ? 'text-emerald-700' : mgmt?.configured ? 'text-amber-700' : 'text-slate-500'}`}>
                {mgmt?.configured && mgmt?.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                {mgmt?.configured ? (mgmt?.ok ? 'Verified' : 'Errors') : management?.configured ? 'Configured' : 'Not Configured'}
              </span>
            </div>
            <p className="text-slate-500">
              <span className="font-mono">api.flagsmith.com/api/v1</span> with{' '}
              <span className="font-mono">Authorization: Token</span> org key held server-side only.
            </p>
            <p className="text-slate-400">
              {management?.configured
                ? `Project ${config.flagsmithManagement?.projectIdConfigured ? '✓' : '✗'} · Env ${config.flagsmithManagement?.environmentIdConfigured ? '✓' : '✗'}`
                : 'Set FLAGSMITH_ORG_API_TOKEN, FLAGSMITH_PROJECT_ID, FLAGSMITH_ENVIRONMENT_ID in .env.local'}
            </p>
            {mgmt?.checkedAt && (
              <p className="text-slate-400">Last check: {new Date(mgmt.checkedAt).toLocaleTimeString()}</p>
            )}
            {mgmt?.errors && Object.keys(mgmt.errors).length > 0 && (
              <pre className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-mono text-[10px] overflow-x-auto">
                {JSON.stringify(mgmt.errors, null, 2)}
              </pre>
            )}
          </div>
        </div>
      </div>

      {/* G. Event Monitor */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
        {sectionTitle(
          <Activity className="w-4.5 h-4.5" />,
          'G. Event Monitor',
          `Telemetry for scope "${dataScope}" — simulated traffic is labelled and separated from live Flagsmith traffic.`
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: '$flag_exposure (server)', value: eventCounts.exposure, hint: 'Variant views' },
            { label: 'checkout_started', value: eventCounts.checkout_started, hint: 'First form interaction' },
            { label: 'checkout_completed', value: summary.totalCompletions, hint: 'Primary metric' },
            { label: 'checkout_abandoned', value: summary.totalAbandonments, hint: 'Simulated drop-off' },
          ].map((m) => (
            <div key={m.label} className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60">
              <p className="text-[11px] text-slate-500 font-mono">{m.label}</p>
              <p className="font-display text-xl font-bold text-slate-900 tabular-nums mt-1">{m.value}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{m.hint}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" /> Live (Flagsmith SDK): {countsByMode.flagsmith}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" /> Simulated (SDK visitors): {countsByMode.simulated_flagsmith}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Settings2 className="w-3.5 h-3.5" /> Local preview: {countsByMode.local_preview}
          </span>
        </div>
      </div>
    </div>
  );
};
