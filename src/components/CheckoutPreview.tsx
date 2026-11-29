import React, { useEffect, useRef, useState } from 'react';
import { useExperiment, useFlags, useFlagsmith, useFlagsmithLoading } from '@flagsmith/flagsmith/react';
import type { IFlagsmithFeature } from '@flagsmith/flagsmith/types';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import {
  FLAG_KEY,
  PRIMARY_METRIC_EVENT,
  SECONDARY_EVENTS,
  flushFlagsmithBuffer,
  parseFlagToAssignment,
  trackFlagsmithProductEvent,
} from '../lib/flagsmithClient';
import {
  FLAG_KEYS,
  getStoredVisitorTraits,
  isFeatureFlagEnabled,
  parseCheckoutUiConfig,
} from '../lib/flagsConfig';
import type {
  CheckoutVariant,
  ExperimentEventType,
  TrafficMode,
} from '../types/experiment';
import type { AppRoute } from './LandingPage';

interface CheckoutPreviewProps {
  visitorId: string;
  flagsmithConnected: boolean;
  flagsmithError: string | null;
  onRotateVisitor: () => Promise<void>;
  onRecordServerEvent: (
    eventType: ExperimentEventType,
    variant: CheckoutVariant,
    mode: TrafficMode,
    metadata?: Record<string, unknown>
  ) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

const PRODUCT_IMAGE_URL = '/src/assets/images/checkout_product_sneakers_1795890022216.jpg';
const PRODUCT_PRICE_INR = 2499;

export const CheckoutPreview: React.FC<CheckoutPreviewProps> = ({
  visitorId,
  flagsmithConnected,
  flagsmithError,
  onRotateVisitor,
  onRecordServerEvent,
  onNavigate,
  onNotify,
}) => {
  const flagsmith = useFlagsmith();
  const loadingState = useFlagsmithLoading();
  // Official React hook for Flagsmith Experimentation; records $flag_exposure when enrolled
  const experimentFlag = useExperiment(FLAG_KEY);

  // Feature flags + remote config evaluated live by the Flagsmith SDK
  const featureFlags = useFlags([
    FLAG_KEYS.CHECKOUT_PREVIEW_ENABLED,
    FLAG_KEYS.RETURNING_CUSTOMER_BANNER_ENABLED,
    FLAG_KEYS.CHECKOUT_UI_CONFIG,
  ]) as unknown as Record<string, IFlagsmithFeature>;

  const checkoutPreviewEnabled = isFeatureFlagEnabled(
    featureFlags[FLAG_KEYS.CHECKOUT_PREVIEW_ENABLED]
  );
  const returningBannerEnabled = isFeatureFlagEnabled(
    featureFlags[FLAG_KEYS.RETURNING_CUSTOMER_BANNER_ENABLED]
  );
  const visitorTraits = getStoredVisitorTraits();
  const showReturningBanner =
    returningBannerEnabled && visitorTraits.customer_type === 'returning';

  const uiConfig = parseCheckoutUiConfig(featureFlags[FLAG_KEYS.CHECKOUT_UI_CONFIG]?.value);

  // Explicit manual UI inspection choice ONLY when Flagsmith env key is not configured
  const [localPreviewVariant, setLocalPreviewVariant] = useState<CheckoutVariant | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  // Variant A (Standard: 6 fields + mandatory account registration)
  const [stdFullName, setStdFullName] = useState('');
  const [stdEmail, setStdEmail] = useState('');
  const [stdPhone, setStdPhone] = useState('');
  const [stdAddress, setStdAddress] = useState('');
  const [stdCity, setStdCity] = useState('');
  const [stdPostalCode, setStdPostalCode] = useState('');
  const [stdAccountPassword, setStdAccountPassword] = useState('');
  const [stdConfirmAccount, setStdConfirmAccount] = useState(false);

  // Variant B (Compact: 3 fields + guest checkout)
  const [cmpFullName, setCmpFullName] = useState('');
  const [cmpPhone, setCmpPhone] = useState('');
  const [cmpDeliveryAddress, setCmpDeliveryAddress] = useState('');
  const [cmpGuestConfirmed, setCmpGuestConfirmed] = useState(true);

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [completionState, setCompletionState] = useState<{
    status: 'idle' | 'completed' | 'abandoned';
    orderId?: string;
    flushedToFlagsmith?: boolean;
  }>({ status: 'idle' });

  const startedForKeyRef = useRef<string | null>(null);
  const exposedForKeyRef = useRef<string | null>(null);
  const formStartTimeRef = useRef<number>(Date.now());

  const isFlagLoading = flagsmithConnected && Boolean(loadingState?.isFetching || loadingState?.isLoading);
  const flagResolvedFromFlagsmith =
    flagsmithConnected && !isFlagLoading && experimentFlag !== null && experimentFlag !== undefined;

  const assignment = flagResolvedFromFlagsmith
    ? parseFlagToAssignment(experimentFlag, true)
    : localPreviewVariant
    ? {
        variant: localPreviewVariant,
        rawValue: localPreviewVariant,
        flagVariantName: null,
        inExperiment: false,
        experimentName: 'UI Inspection Mode (Flagsmith Key Not Configured)',
        reason: 'Explicit manual UI inspection',
        fromFlagsmith: false,
      }
    : null;

  const activeVariant = assignment?.variant ?? null;
  const activeMode: TrafficMode = flagsmithConnected ? 'flagsmith' : 'local_preview';
  const sessionKey = activeVariant ? `${visitorId}:${activeVariant}:${activeMode}` : null;

  useEffect(() => {
    setCompletionState({ status: 'idle' });
    setFormError(null);
    formStartTimeRef.current = Date.now();
  }, [visitorId, activeVariant]);

  useEffect(() => {
    if (!sessionKey || !activeVariant || !assignment) return;
    if (exposedForKeyRef.current === sessionKey) return;
    exposedForKeyRef.current = sessionKey;

    void onRecordServerEvent('exposure', activeVariant, activeMode, {
      fieldsCount: activeVariant === 'standard' ? 6 : 3,
      inExperiment: assignment.inExperiment,
      checkoutType: activeVariant === 'standard' ? 'account_required' : 'guest',
    });
  }, [sessionKey, activeVariant, activeMode, assignment, onRecordServerEvent]);

  const handleFirstInteraction = () => {
    if (!sessionKey || !activeVariant) return;
    if (startedForKeyRef.current === sessionKey || completionState.status !== 'idle') return;
    startedForKeyRef.current = sessionKey;

    const meta = {
      variant: activeVariant,
      fieldsCount: activeVariant === 'standard' ? 6 : 3,
      checkoutType: activeVariant === 'standard' ? 'account_required' : 'guest',
    };

    if (flagsmithConnected) {
      void trackFlagsmithProductEvent(SECONDARY_EVENTS.STARTED, visitorId, meta, false);
    }
    void onRecordServerEvent('checkout_started', activeVariant, activeMode, meta);
  };

  const handleCompleteOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVariant) return;
    setFormError(null);

    if (activeVariant === 'standard') {
      if (
        !stdFullName.trim() ||
        !stdEmail.trim() ||
        !stdPhone.trim() ||
        !stdAddress.trim() ||
        !stdCity.trim() ||
        !stdPostalCode.trim()
      ) {
        setFormError('Please fill in all 6 checkout fields.');
        return;
      }
      if (!stdEmail.includes('@') || !stdEmail.includes('.')) {
        setFormError('Please enter a valid email address.');
        return;
      }
      if (stdPhone.replace(/\D/g, '').length < 8) {
        setFormError('Please enter a valid phone number.');
        return;
      }
      if (stdAccountPassword.trim().length < 6 || !stdConfirmAccount) {
        setFormError(
          'Standard Checkout requires creating a store account (minimum 6-character password and registration confirmation).'
        );
        return;
      }
    } else {
      if (!cmpFullName.trim() || !cmpPhone.trim() || !cmpDeliveryAddress.trim()) {
        setFormError('Please fill in all 3 essential checkout fields.');
        return;
      }
      if (cmpPhone.replace(/\D/g, '').length < 8) {
        setFormError('Please enter a valid phone number.');
        return;
      }
    }

    handleFirstInteraction();
    setIsSubmitting(true);

    const durationMs = Math.max(250, Date.now() - formStartTimeRef.current);
    const metadata = {
      variant: activeVariant,
      orderValue: PRODUCT_PRICE_INR,
      fieldsCount: activeVariant === 'standard' ? 6 : 3,
      durationMs,
      checkoutType: activeVariant === 'standard' ? 'account_required' : 'guest',
    };

    let flushed = false;
    if (flagsmithConnected) {
      flushed = await trackFlagsmithProductEvent(
        PRIMARY_METRIC_EVENT,
        visitorId,
        metadata,
        true
      );
      await flushFlagsmithBuffer();
    }

    await onRecordServerEvent('checkout_completed', activeVariant, activeMode, metadata);

    const orderId = `CX-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    setIsSubmitting(false);
    setCompletionState({
      status: 'completed',
      orderId,
      flushedToFlagsmith: flushed,
    });

    onNotify(
      `Demo Order ${orderId} Confirmed`,
      `Recorded checkout_completed on ${
        activeVariant === 'standard' ? 'Variant A (Standard)' : 'Variant B (Compact)'
      }.`,
      'success'
    );
  };

  const handleAbandonCheckout = async () => {
    if (!activeVariant) return;
    handleFirstInteraction();
    setIsSubmitting(true);
    const metadata = {
      variant: activeVariant,
      fieldsCount: activeVariant === 'standard' ? 6 : 3,
      durationMs: Math.max(250, Date.now() - formStartTimeRef.current),
      checkoutType: activeVariant === 'standard' ? 'account_required' : 'guest',
    };

    if (flagsmithConnected) {
      await trackFlagsmithProductEvent(SECONDARY_EVENTS.ABANDONED, visitorId, metadata, true);
      await flushFlagsmithBuffer();
    }
    await onRecordServerEvent('checkout_abandoned', activeVariant, activeMode, metadata);

    setIsSubmitting(false);
    setCompletionState({ status: 'abandoned' });
    onNotify(
      'Checkout Abandoned Recorded',
      `Tracked checkout_abandoned without a conversion.`,
      'info'
    );
  };

  const handleNewVisitor = async () => {
    setIsRotating(true);
    setStdFullName('');
    setStdEmail('');
    setStdPhone('');
    setStdAddress('');
    setStdCity('');
    setStdPostalCode('');
    setStdAccountPassword('');
    setStdConfirmAccount(false);
    setCmpFullName('');
    setCmpPhone('');
    setCmpDeliveryAddress('');
    startedForKeyRef.current = null;
    exposedForKeyRef.current = null;
    await onRotateVisitor();
    setIsRotating(false);
    onNotify('New Visitor UUID Generated', 'Re-identified with Flagsmith for fresh flag evaluation.', 'info');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700 mb-1">
            Live Experiment Surface · Flag: {FLAG_KEY}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Checkout Preview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Everyday Sneakers (₹2,499) across Flagsmith-assigned Standard vs Compact checkout flows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleNewVisitor}
            disabled={isRotating}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRotating ? 'animate-spin' : ''}`} />
            New Visitor Identity
          </button>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="px-4 py-2 text-sm font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Analytics
          </button>
        </div>
      </div>

      {/* Flagsmith Connection / Status Banner */}
      {flagsmithConnected ? (
        <div className="bg-white border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <UserCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
            <div className="text-sm">
              <p className="font-medium text-slate-900">
                Flagsmith Experimentation Connected
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Visitor <span className="font-mono text-slate-800">{visitorId.slice(0, 12)}…</span>{' '}
                {assignment ? (
                  <>
                    resolved variation{' '}
                    <strong className="font-mono text-indigo-700">{assignment.variant}</strong>
                    {' · '}
                    {assignment.inExperiment
                      ? `Enrolled in "${assignment.experimentName ?? 'Checkout Friction Optimization'}"`
                      : 'Flag evaluated from Flagsmith (enable Warehouse & Experiment to enroll traffic)'}
                  </>
                ) : (
                  'Loading assigned Flagsmith experiment variation…'
                )}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-emerald-700 whitespace-nowrap shrink-0">
            events: {flagsmith.eventsEnabled ? 'enabled' : 'off'}
          </span>
        </div>
      ) : (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-slate-900">
                Flagsmith Environment Key Not Configured — UI Inspection Only
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {flagsmithError ||
                  'Real A/B assignment is disabled without VITE_FLAGSMITH_ENVIRONMENT_KEY (or NEXT_PUBLIC_FLAGSMITH_ENVIRONMENT_KEY). Choose a variant below strictly to inspect the checkout UI.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-amber-200 rounded-lg shrink-0 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setLocalPreviewVariant('standard')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeVariant === 'standard'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Inspect Variant A (6 Fields)
            </button>
            <button
              type="button"
              onClick={() => setLocalPreviewVariant('compact')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeVariant === 'compact'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Inspect Variant B (3 Fields)
            </button>
          </div>
        </div>
      )}

      {/* Feature flag gate: checkout_preview_enabled */}
      {!checkoutPreviewEnabled ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="font-display text-lg font-semibold text-slate-900">
            Checkout Preview Disabled by Feature Flag
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            The Flagsmith feature flag <span className="font-mono text-xs">checkout_preview_enabled</span>{' '}
            currently evaluates to disabled for this visitor. Enable it in Flagsmith to restore access.
          </p>
        </div>
      ) : isFlagLoading ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-10 space-y-4">
          <div className="h-5 w-48 bg-slate-100 rounded animate-pulse" />
          <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
          <p className="text-xs text-slate-500">
            Identifying visitor UUID and fetching <span className="font-mono">checkout_layout</span> from Flagsmith…
          </p>
        </div>
      ) : !activeVariant ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center space-y-4">
          <p className="font-display text-lg font-semibold text-slate-900">
            Awaiting Flagsmith Variation Assignment
          </p>
          <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
            ConvertX AI never guesses or randomly assigns A/B variants in frontend code. Configure your
            Flagsmith Environment Key in Secrets or <span className="font-mono text-xs">.env.local</span>,
            or pick a UI layout above to manually inspect the checkout forms.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setLocalPreviewVariant('standard')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Inspect Variant A (Standard · 6 Fields)
            </button>
            <button
              type="button"
              onClick={() => setLocalPreviewVariant('compact')}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
            >
              Inspect Variant B (Compact · 3 Fields)
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Checkout Form */}
          <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-5 mb-6 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">
                  {activeVariant === 'standard'
                    ? 'Variant A · Control (Account Registration Required)'
                    : 'Variant B · Variation (Guest Checkout Enabled)'}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                  {activeVariant === 'standard'
                    ? 'Standard Checkout (6 Fields)'
                    : 'Compact Guest Checkout (3 Fields)'}
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {activeVariant === 'standard' ? '6 fields + account' : '3 fields · guest'}
              </span>
            </div>

            {/* Returning customer banner — segment-targeted via Flagsmith traits */}
            {showReturningBanner && (
              <div className="mb-5 p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center gap-2.5 text-xs text-indigo-900">
                <UserCheck className="w-4 h-4 shrink-0" />
                <span>
                  Welcome back! Flagsmith segment <span className="font-mono">Returning Customers</span>{' '}
                  matched via <span className="font-mono">customer_type=returning</span> — enjoy priority
                  guest checkout.
                </span>
              </div>
            )}

            {completionState.status === 'completed' ? (
              <div className="py-8 space-y-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      Demo Order Confirmed · {completionState.orderId}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1">
                      Conversion event{' '}
                      <span className="font-mono text-xs text-slate-900">checkout_completed</span>{' '}
                      recorded for visitor{' '}
                      <span className="font-mono text-xs text-slate-900">
                        {visitorId.slice(0, 12)}…
                      </span>{' '}
                      on{' '}
                      <strong>
                        {activeVariant === 'standard'
                          ? 'Variant A (Standard)'
                          : 'Variant B (Compact)'}
                      </strong>
                      .
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 space-y-1.5">
                  <div className="flex justify-between">
                    <span>Product</span>
                    <span className="text-slate-900 font-medium">Everyday Sneakers</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Event Name</span>
                    <span className="font-mono text-slate-900">checkout_completed</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Telemetry Channel</span>
                    <span className="font-mono text-slate-900">
                      {completionState.flushedToFlagsmith
                        ? 'Flagsmith SDK (flushed) + Server Log'
                        : 'UI Inspection Log'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Order Total (Demo)</span>
                    <span className="font-mono tabular-nums text-slate-900">₹2,499</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleNewVisitor}
                    className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
                  >
                    Test Another Visitor
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('analytics')}
                    className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Inspect Updated Analytics
                  </button>
                </div>
              </div>
            ) : completionState.status === 'abandoned' ? (
              <div className="py-8 space-y-5">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      Checkout Abandoned
                    </h3>
                    <p className="text-sm text-slate-600 mt-1">
                      Recorded{' '}
                      <span className="font-mono text-xs text-slate-900">checkout_abandoned</span>{' '}
                      for{' '}
                      <strong>
                        {activeVariant === 'standard'
                          ? 'Variant A (Standard)'
                          : 'Variant B (Compact)'}
                      </strong>{' '}
                      without emitting a purchase completion.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCompletionState({ status: 'idle' })}
                    className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
                  >
                    Resume Checkout
                  </button>
                  <button
                    type="button"
                    onClick={handleNewVisitor}
                    className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    New Visitor Identity
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCompleteOrder} className="space-y-4">
                {activeVariant === 'standard' ? (
                  <>
                    {/* Variant A: 6 Fields + Required Account Registration */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="std-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                          1. Full Name
                        </label>
                        <input
                          id="std-name"
                          type="text"
                          value={stdFullName}
                          onFocus={handleFirstInteraction}
                          onChange={(e) => setStdFullName(e.target.value)}
                          placeholder="Rohan Sharma"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                      </div>
                      <div>
                        <label htmlFor="std-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                          2. Email Address
                        </label>
                        <input
                          id="std-email"
                          type="email"
                          value={stdEmail}
                          onFocus={handleFirstInteraction}
                          onChange={(e) => setStdEmail(e.target.value)}
                          placeholder="rohan@example.com"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="std-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                          3. Phone Number
                        </label>
                        <input
                          id="std-phone"
                          type="tel"
                          value={stdPhone}
                          onFocus={handleFirstInteraction}
                          onChange={(e) => setStdPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                      </div>
                      <div>
                        <label htmlFor="std-address" className="block text-xs font-medium text-slate-700 mb-1.5">
                          4. Address
                        </label>
                        <input
                          id="std-address"
                          type="text"
                          value={stdAddress}
                          onFocus={handleFirstInteraction}
                          onChange={(e) => setStdAddress(e.target.value)}
                          placeholder="14 MG Road, Indiranagar"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="std-city" className="block text-xs font-medium text-slate-700 mb-1.5">
                          5. City
                        </label>
                        <input
                          id="std-city"
                          type="text"
                          value={stdCity}
                          onFocus={handleFirstInteraction}
                          onChange={(e) => setStdCity(e.target.value)}
                          placeholder="Bengaluru"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                      </div>
                      <div>
                        <label htmlFor="std-postal" className="block text-xs font-medium text-slate-700 mb-1.5">
                          6. Postal Code
                        </label>
                        <input
                          id="std-postal"
                          type="text"
                          value={stdPostalCode}
                          onFocus={handleFirstInteraction}
                          onChange={(e) => setStdPostalCode(e.target.value)}
                          placeholder="560038"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600 font-mono"
                        />
                      </div>
                    </div>

                    {/* Mandatory Account Registration */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                      <p className="text-xs font-semibold text-slate-900">
                        Account Registration Required (Standard Checkout)
                      </p>
                      <div>
                        <label htmlFor="std-pass" className="block text-xs font-medium text-slate-700 mb-1">
                          Create Demo Store Password (min. 6 characters)
                        </label>
                        <input
                          id="std-pass"
                          type="password"
                          value={stdAccountPassword}
                          onFocus={handleFirstInteraction}
                          onChange={(e) => setStdAccountPassword(e.target.value)}
                          placeholder="••••••"
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                      </div>
                      <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={stdConfirmAccount}
                          onChange={(e) => {
                            handleFirstInteraction();
                            setStdConfirmAccount(e.target.checked);
                          }}
                          className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Create an account to complete this standard checkout order.</span>
                      </label>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Variant B: 3 Fields + Guest Checkout */}
                    <div>
                      <label htmlFor="cmp-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                        1. Full Name
                      </label>
                      <input
                        id="cmp-name"
                        type="text"
                        value={cmpFullName}
                        onFocus={handleFirstInteraction}
                        onChange={(e) => setCmpFullName(e.target.value)}
                        placeholder="Rohan Sharma"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                      />
                    </div>

                    <div>
                      <label htmlFor="cmp-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                        2. Phone Number
                      </label>
                      <input
                        id="cmp-phone"
                        type="tel"
                        value={cmpPhone}
                        onFocus={handleFirstInteraction}
                        onChange={(e) => setCmpPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                      />
                    </div>

                    <div>
                      <label htmlFor="cmp-address" className="block text-xs font-medium text-slate-700 mb-1.5">
                        3. Delivery Address
                      </label>
                      <input
                        id="cmp-address"
                        type="text"
                        value={cmpDeliveryAddress}
                        onFocus={handleFirstInteraction}
                        onChange={(e) => setCmpDeliveryAddress(e.target.value)}
                        placeholder="14 MG Road, Indiranagar, Bengaluru 560038"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                      />
                    </div>

                    <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200/80 flex items-center justify-between gap-3">
                      <label className="flex items-center gap-2.5 text-xs font-medium text-indigo-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cmpGuestConfirmed}
                          onChange={(e) => setCmpGuestConfirmed(e.target.checked)}
                          className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Guest Checkout (No account registration required)</span>
                      </label>
                    </div>
                  </>
                )}

                {formError && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                    {formError}
                  </p>
                )}

                <div className="pt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-3 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Lock className="w-4 h-4" />
                    {isSubmitting ? 'Placing Demo Order…' : uiConfig.button_label}
                  </button>

                  <button
                    type="button"
                    onClick={handleAbandonCheckout}
                    disabled={isSubmitting}
                    className="px-4 py-2.5 text-xs font-medium text-slate-600 hover:text-rose-700 transition-colors cursor-pointer"
                  >
                    Simulate Abandonment
                  </button>
                </div>

                <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  Demo order simulation only. No real payment details are collected or processed.
                </p>
                {uiConfig.show_trust_message && uiConfig.checkout_reassurance_text && (
                  <p className="text-xs text-slate-400">
                    {uiConfig.checkout_reassurance_text}
                  </p>
                )}
                {uiConfig.support_contact_enabled && (
                  <p className="text-xs text-slate-400">
                    Need help? Contact support@convertx.ai — responses within 24h.
                  </p>
                )}
              </form>
            )}
          </div>

          {/* Right: Order Summary + Instrumentation Inspector */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
                Order Summary
              </h3>

              <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
                <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0 flex items-center justify-center">
                  {!imageFailed ? (
                    <img
                      src={PRODUCT_IMAGE_URL}
                      alt="Everyday Sneakers"
                      referrerPolicy="no-referrer"
                      onError={() => setImageFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ShoppingBag className="w-8 h-8 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    Everyday Sneakers
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Off-White & Slate Indigo · UK 9 · Qty 1
                  </p>
                  <p className="text-sm font-mono tabular-nums font-medium text-slate-900 mt-2">
                    ₹2,499
                  </p>
                </div>
              </div>

              <div className="py-4 space-y-2.5 text-sm border-b border-slate-100">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">₹2,499</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Standard Express Shipping</span>
                  <span className="text-emerald-700 font-medium">Free</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Taxes</span>
                  <span className="text-slate-500">Included</span>
                </div>
                {uiConfig.shipping_message && (
                  <p className="text-xs text-indigo-700 pt-1">{uiConfig.shipping_message}</p>
                )}
                {uiConfig.show_delivery_estimate && (
                  <p className="text-xs text-slate-500">
                    Estimated delivery: 3–5 business days
                  </p>
                )}
              </div>

              <div className="pt-4 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">Total Payable</span>
                <span className="font-display text-xl font-bold font-mono tabular-nums text-slate-900">
                  ₹2,499
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-900">Visitor Instrumentation</span>
                <a
                  href="https://docs.flagsmith.com/experimentation/run-an-experiment"
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                >
                  Flagsmith Docs <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="space-y-2 text-slate-600 pt-1">
                <div className="flex justify-between gap-4">
                  <span>Visitor UUID</span>
                  <span className="font-mono text-slate-900 truncate max-w-[180px]" title={visitorId}>
                    {visitorId}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>Flagsmith Key</span>
                  <span className="font-mono text-slate-900">{FLAG_KEY}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>Assigned Variant</span>
                  <span className="font-mono text-indigo-700">{activeVariant}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>Primary Metric</span>
                  <span className="font-mono text-slate-900">{PRIMARY_METRIC_EVENT}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
