import React, { useCallback, useEffect, useState } from 'react';
import { FlagsmithProvider } from '@flagsmith/flagsmith/react';
import {
  flagsmith,
  getOrCreateVisitorId,
  identifyFlagsmithVisitor,
  initializeFlagsmithSdk,
  rotateVisitorId,
} from './lib/flagsmithClient';
import { SAMPLE_BENCHMARK_SUMMARY } from './data/sampleDemoData';
import { syncVisitorTraitsToFlagsmith } from './lib/flagsConfig';
import type {
  AnalyticsSummary,
  CheckoutVariant,
  ClientConfig,
  DataScope,
  ExperimentEventType,
  ToastMessage,
  TrafficMode,
} from './types/experiment';
import { LandingPage, type AppRoute } from './components/LandingPage';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { DashboardOverview } from './components/DashboardOverview';
import { ExperimentLab } from './components/ExperimentLab';
import { CheckoutPreview } from './components/CheckoutPreview';
import { AnalyticsView } from './components/AnalyticsView';
import { AIInsightsPanel } from './components/AIInsightsPanel';
import { ExperimentHistory } from './components/ExperimentHistory';
import { SettingsView } from './components/SettingsView';
import { IntegrationCenter } from './components/IntegrationCenter';
import { ToastContainer } from './components/ToastContainer';

const EMPTY_SUMMARY: AnalyticsSummary = {
  totalExposures: 0,
  totalStarts: 0,
  totalCompletions: 0,
  totalAbandonments: 0,
  overallConversionRate: 0,
  relativeLiftPercent: null,
  winProbability: null,
  leadingVariant: 'insufficient_data',
  standard: {
    variant: 'standard',
    label: 'Variant A — Standard',
    fieldsCount: 6,
    exposures: 0,
    starts: 0,
    completions: 0,
    abandonments: 0,
    completionRate: 0,
    startToCompleteRate: 0,
  },
  compact: {
    variant: 'compact',
    label: 'Variant B — Compact',
    fieldsCount: 3,
    exposures: 0,
    starts: 0,
    completions: 0,
    abandonments: 0,
    completionRate: 0,
    startToCompleteRate: 0,
  },
  timeline: [],
  recentEvents: [],
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [visitorId, setVisitorId] = useState<string>(() => getOrCreateVisitorId());

  const [config, setConfig] = useState<ClientConfig>({
    flagsmithEnvironmentKey: (import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_KEY || '').trim(),
    geminiConfigured: false,
    flagKey: 'checkout_layout',
    experimentName: 'Checkout Friction Optimization',
    primaryMetricEvent: 'checkout_completed',
  });

  const [flagsmithConnected, setFlagsmithConnected] = useState(false);
  const [flagsmithError, setFlagsmithError] = useState<string | null>(null);

  const [dataScope, setDataScope] = useState<DataScope>('all');
  const [recordedSummary, setRecordedSummary] = useState<AnalyticsSummary>(EMPTY_SUMMARY);
  const [countsByMode, setCountsByMode] = useState({
    flagsmith: 0,
    simulated_flagsmith: 0,
    local_preview: 0,
  });
  const [eventsLoading, setEventsLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (
      title: string,
      description?: string,
      tone: 'success' | 'info' | 'warning' | 'error' = 'info'
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchEvents = useCallback(async (scope: DataScope) => {
    if (scope === 'sample_benchmark') return;
    try {
      const apiScope =
        scope === 'live' ? 'live' : scope === 'simulated' ? 'simulated' : 'all';
      const res = await fetch(`/api/events?scope=${apiScope}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.summary) {
        setRecordedSummary(data.summary);
      }
      if (data.countsByMode) {
        setCountsByMode(data.countsByMode);
      }
    } catch {
      // ignore transient errors
    } finally {
      setEventsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      let resolvedKey = (import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_KEY || '').trim();
      try {
        const res = await fetch('/api/config');
        if (res.ok) {
          const serverCfg: ClientConfig = await res.json();
          if (active) {
            if (!resolvedKey && serverCfg.flagsmithEnvironmentKey) {
              resolvedKey = serverCfg.flagsmithEnvironmentKey;
            }
            setConfig({
              ...serverCfg,
              flagsmithEnvironmentKey: resolvedKey,
            });
          }
        }
      } catch {
        // fallback to Vite env
      }

      if (resolvedKey) {
        const result = await initializeFlagsmithSdk(resolvedKey, visitorId);
        if (result.ok) {
          // Push segment-targeting traits (customer_type, is_internal_tester,
          // device_type, order_count) so Flagsmith Segments can evaluate rules.
          await syncVisitorTraitsToFlagsmith();
        }
        if (active) {
          setFlagsmithConnected(result.ok);
          setFlagsmithError(result.error ?? null);
        }
      } else if (active) {
        setFlagsmithConnected(false);
        setFlagsmithError(null);
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void fetchEvents(dataScope);
  }, [dataScope, fetchEvents]);

  const handleRotateVisitor = useCallback(async () => {
    const nextUuid = rotateVisitorId();
    setVisitorId(nextUuid);
    if (flagsmithConnected) {
      await identifyFlagsmithVisitor(nextUuid);
    }
  }, [flagsmithConnected]);

  const handleRecordServerEvent = useCallback(
    async (
      eventType: ExperimentEventType,
      variant: CheckoutVariant,
      mode: TrafficMode,
      metadata?: Record<string, unknown>,
      customVisitorId?: string
    ) => {
      try {
        await fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visitorId: customVisitorId ?? visitorId,
            variant,
            eventType,
            mode,
            metadata,
          }),
        });
        await fetchEvents(dataScope);
      } catch {
        // ignore transient errors
      }
    },
    [visitorId, dataScope, fetchEvents]
  );

  const handleResetRecorded = useCallback(async () => {
    try {
      await fetch('/api/events/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      await fetchEvents(dataScope);
    } catch {
      // ignore
    }
  }, [dataScope, fetchEvents]);

  const activeSummary =
    dataScope === 'sample_benchmark' ? SAMPLE_BENCHMARK_SUMMARY : recordedSummary;

  const content = (() => {
    if (route === 'landing') {
      return (
        <LandingPage
          onNavigate={setRoute}
          flagsmithConnected={flagsmithConnected}
        />
      );
    }

    return (
      <WorkspaceLayout
        currentRoute={route}
        onNavigate={setRoute}
        flagsmithConnected={flagsmithConnected}
      >
        {route === 'overview' && (
          <DashboardOverview
            summary={activeSummary}
            dataScope={dataScope}
            onChangeScope={setDataScope}
            countsByMode={countsByMode}
            flagsmithConnected={flagsmithConnected}
            onResetRecorded={handleResetRecorded}
            onNavigate={setRoute}
            onNotify={pushToast}
            isLoading={eventsLoading && dataScope !== 'sample_benchmark'}
          />
        )}
        {route === 'lab' && (
          <ExperimentLab
            flagsmithConnected={flagsmithConnected}
            flagsmithEnvironmentKey={config.flagsmithEnvironmentKey}
            summary={activeSummary}
            onRecordServerEvent={handleRecordServerEvent}
            onNavigate={setRoute}
            onNotify={pushToast}
          />
        )}
        {route === 'checkout' && (
          <CheckoutPreview
            visitorId={visitorId}
            flagsmithConnected={flagsmithConnected}
            flagsmithError={flagsmithError}
            onRotateVisitor={handleRotateVisitor}
            onRecordServerEvent={handleRecordServerEvent}
            onNavigate={setRoute}
            onNotify={pushToast}
          />
        )}
        {route === 'analytics' && (
          <AnalyticsView
            summary={activeSummary}
            dataScope={dataScope}
            onChangeScope={setDataScope}
            countsByMode={countsByMode}
            onNavigate={setRoute}
          />
        )}
        {route === 'insights' && (
          <AIInsightsPanel
            summary={activeSummary}
            dataScope={dataScope}
            onChangeScope={setDataScope}
            geminiConfigured={config.geminiConfigured}
          />
        )}
        {route === 'history' && (
          <ExperimentHistory
            summary={activeSummary}
            flagsmithConnected={flagsmithConnected}
            onNavigate={setRoute}
          />
        )}
        {route === 'integration' && (
          <IntegrationCenter
            config={config}
            flagsmithConnected={flagsmithConnected}
            flagsmithError={flagsmithError}
            visitorId={visitorId}
            summary={activeSummary}
            countsByMode={countsByMode}
            dataScope={dataScope}
            onNavigate={setRoute}
            onNotify={pushToast}
          />
        )}
        {route === 'settings' && (
          <SettingsView
            config={config}
            visitorId={visitorId}
            flagsmithConnected={flagsmithConnected}
            flagsmithError={flagsmithError}
            onRotateVisitor={handleRotateVisitor}
            onNotify={pushToast}
          />
        )}
      </WorkspaceLayout>
    );
  })();

  return (
    <FlagsmithProvider flagsmith={flagsmith}>
      {content}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </FlagsmithProvider>
  );
}
