import flagsmith, { createFlagsmithInstance } from '@flagsmith/flagsmith';
import type { IFlagsmithFeature } from '@flagsmith/flagsmith/types';
import type { CheckoutVariant, ExperimentEventType } from '../types/experiment';

export const FLAG_KEY = 'checkout_layout';
export const PRIMARY_METRIC_EVENT = 'checkout_completed';
export const SECONDARY_EVENTS = {
  STARTED: 'checkout_started',
  ABANDONED: 'checkout_abandoned',
} as const;

const VISITOR_STORAGE_KEY = 'convertx_visitor_uuid';

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return createUuid();
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 8) {
      return existing;
    }
    const fresh = createUuid();
    window.localStorage.setItem(VISITOR_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return createUuid();
  }
}

export function rotateVisitorId(): string {
  const fresh = createUuid();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(VISITOR_STORAGE_KEY, fresh);
    } catch {
      // ignore storage errors
    }
  }
  return fresh;
}

export interface FlagsmithAssignment {
  variant: CheckoutVariant;
  rawValue: string | null;
  flagVariantName: string | null;
  inExperiment: boolean;
  experimentName: string | null;
  reason: string | null;
  fromFlagsmith: boolean;
}

export function parseFlagToAssignment(
  flag: IFlagsmithFeature | null | undefined,
  fromFlagsmith: boolean
): FlagsmithAssignment {
  const rawVal =
    flag?.value !== undefined && flag?.value !== null ? String(flag.value).trim() : null;
  const normalized = rawVal?.toLowerCase();
  // Support both 'compact' variation and 'standard' / 'control' baseline keys
  const variant: CheckoutVariant = normalized === 'compact' ? 'compact' : 'standard';

  return {
    variant,
    rawValue: rawVal,
    flagVariantName: flag?.variant ?? null,
    inExperiment: Boolean(flag?.experiment?.inExperiment),
    experimentName: flag?.experiment?.name ?? null,
    reason: flag?.reason ?? null,
    fromFlagsmith,
  };
}

let exitListenersAttached = false;

export function attachFlagsmithExitFlush(): void {
  if (typeof window === 'undefined' || exitListenersAttached) return;
  exitListenersAttached = true;

  const handleFlush = () => {
    if (flagsmith.initialised && flagsmith.eventsEnabled) {
      void flagsmith.flushEvents();
    }
  };

  window.addEventListener('pagehide', handleFlush);
  window.addEventListener('beforeunload', handleFlush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      handleFlush();
    }
  });
}

export async function initializeFlagsmithSdk(
  environmentKey: string,
  visitorId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!environmentKey) {
    return { ok: false, error: 'Flagsmith environment key not configured.' };
  }

  try {
    attachFlagsmithExitFlush();
    await flagsmith.init({
      environmentID: environmentKey,
      identity: visitorId,
      enableEvents: true,
      cacheFlags: false,
      enableAnalytics: false,
    });
    await flagsmith.identify(visitorId);
    return { ok: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Flagsmith initialization failed.';
    return { ok: false, error: message };
  }
}

export async function identifyFlagsmithVisitor(visitorId: string): Promise<void> {
  if (!flagsmith.initialised) return;
  await flagsmith.identify(visitorId);
}

export function getFlagsmithExperimentFlag(): IFlagsmithFeature | null {
  if (!flagsmith.initialised) return null;
  return flagsmith.getExperimentFlag(FLAG_KEY);
}

export async function trackFlagsmithProductEvent(
  eventName: string,
  visitorId: string,
  metadata?: Record<string, unknown>,
  flushImmediately = false
): Promise<boolean> {
  if (!flagsmith.initialised || !flagsmith.eventsEnabled) {
    return false;
  }

  flagsmith.trackEvent(eventName, {
    identifier: visitorId,
    value: eventName === PRIMARY_METRIC_EVENT ? 1 : undefined,
    metadata,
  });

  if (flushImmediately) {
    await flagsmith.flushEvents();
  }
  return true;
}

export async function flushFlagsmithBuffer(): Promise<void> {
  if (flagsmith.initialised && flagsmith.eventsEnabled) {
    await flagsmith.flushEvents();
  }
}

export interface SimulatedRunReport {
  totalVisitors: number;
  standardAssigned: number;
  compactAssigned: number;
  completionsSent: number;
  abandonmentsSent: number;
  inExperimentCount: number;
}

/**
 * Runs a safe batch of unique simulated visitors using ONLY the official
 * @flagsmith/flagsmith SDK (createFlagsmithInstance -> identify -> getExperimentFlag
 * -> trackEvent -> flushEvents -> close). Never fabricates Flagsmith variant splits.
 */
export async function runSimulatedFlagsmithTraffic(opts: {
  environmentKey: string;
  visitorCount: number;
  standardCompletionRatePct: number;
  compactCompletionRatePct: number;
  onRecordServerEvent: (
    visitorId: string,
    eventType: ExperimentEventType,
    variant: CheckoutVariant,
    metadata?: Record<string, unknown>
  ) => Promise<void>;
  onProgress?: (completed: number, total: number) => void;
}): Promise<SimulatedRunReport> {
  const {
    environmentKey,
    visitorCount,
    standardCompletionRatePct,
    compactCompletionRatePct,
    onRecordServerEvent,
    onProgress,
  } = opts;

  const report: SimulatedRunReport = {
    totalVisitors: visitorCount,
    standardAssigned: 0,
    compactAssigned: 0,
    completionsSent: 0,
    abandonmentsSent: 0,
    inExperimentCount: 0,
  };

  for (let i = 0; i < visitorCount; i += 1) {
    const simVisitorId = `sim-${createUuid()}`;
    const simClient = createFlagsmithInstance();

    try {
      await simClient.init({
        environmentID: environmentKey,
        identity: simVisitorId,
        enableEvents: true,
        cacheFlags: false,
        enableAnalytics: false,
      });
      await simClient.identify(simVisitorId);

      // Evaluate experiment flag & trigger Flagsmith $flag_exposure if enrolled
      const flag = simClient.getExperimentFlag(FLAG_KEY);
      const assignment = parseFlagToAssignment(flag, true);
      const variant = assignment.variant;

      if (assignment.inExperiment) {
        report.inExperimentCount += 1;
      }
      if (variant === 'compact') {
        report.compactAssigned += 1;
      } else {
        report.standardAssigned += 1;
      }

      const meta = {
        variant,
        orderValue: 2499,
        fieldsCount: variant === 'standard' ? 6 : 3,
        inExperiment: assignment.inExperiment,
        checkoutType: variant === 'standard' ? 'account_required' : 'guest',
        simulated: true,
      };

      await onRecordServerEvent(simVisitorId, 'exposure', variant, meta);

      simClient.trackEvent(SECONDARY_EVENTS.STARTED, {
        identifier: simVisitorId,
        metadata: meta,
      });
      await onRecordServerEvent(simVisitorId, 'checkout_started', variant, meta);

      const threshold =
        variant === 'compact' ? compactCompletionRatePct : standardCompletionRatePct;
      const shouldComplete = Math.random() * 100 < threshold;

      if (shouldComplete) {
        simClient.trackEvent(PRIMARY_METRIC_EVENT, {
          identifier: simVisitorId,
          value: 1,
          metadata: meta,
        });
        await onRecordServerEvent(simVisitorId, 'checkout_completed', variant, meta);
        report.completionsSent += 1;
      } else {
        simClient.trackEvent(SECONDARY_EVENTS.ABANDONED, {
          identifier: simVisitorId,
          metadata: meta,
        });
        await onRecordServerEvent(simVisitorId, 'checkout_abandoned', variant, meta);
        report.abandonmentsSent += 1;
      }

      await simClient.flushEvents();
      await simClient.close(2500);
    } catch {
      // Ensure client closes even on individual visitor network error
      try {
        await simClient.close(1000);
      } catch {
        // ignore
      }
    }

    if (onProgress) {
      onProgress(i + 1, visitorCount);
    }
  }

  return report;
}

export { flagsmith };
