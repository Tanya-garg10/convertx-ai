export type CheckoutVariant = 'standard' | 'compact';

export type TrafficMode = 'flagsmith' | 'simulated_flagsmith' | 'local_preview';

export type DataScope = 'live' | 'simulated' | 'all' | 'sample_benchmark';

export type ExperimentEventType =
  | 'exposure'
  | 'checkout_started'
  | 'checkout_completed'
  | 'checkout_abandoned';

export interface ExperimentEventRecord {
  id: string;
  visitorId: string;
  variant: CheckoutVariant;
  eventType: ExperimentEventType;
  mode: TrafficMode;
  timestamp: string;
  metadata?: {
    orderValue?: number;
    fieldsCount?: number;
    durationMs?: number;
    inExperiment?: boolean;
    checkoutType?: 'account_required' | 'guest';
  };
}

export interface VariantMetrics {
  variant: CheckoutVariant;
  label: string;
  fieldsCount: number;
  exposures: number;
  starts: number;
  completions: number;
  abandonments: number;
  completionRate: number;
  startToCompleteRate: number;
}

export interface TimelinePoint {
  bucket: string;
  standardExposures: number;
  compactExposures: number;
  standardStarts: number;
  standardCompletions: number;
  compactStarts: number;
  compactCompletions: number;
}

export interface AnalyticsSummary {
  totalExposures: number;
  totalStarts: number;
  totalCompletions: number;
  totalAbandonments: number;
  overallConversionRate: number;
  relativeLiftPercent: number | null;
  winProbability: number | null;
  leadingVariant: CheckoutVariant | 'tie' | 'insufficient_data';
  standard: VariantMetrics;
  compact: VariantMetrics;
  timeline: TimelinePoint[];
  recentEvents: ExperimentEventRecord[];
}

export interface AIInsightResult {
  experimentSummary: string;
  dataSufficiencyStatus: 'insufficient' | 'directional' | 'sufficient';
  betterPerformingVariant: 'standard' | 'compact' | 'insufficient_data';
  conversionDifferences: string;
  potentialFrictionReasons: string[];
  optimizationRecommendations: string[];
  suggestedNextExperiment: string;
  analyzedAt: string;
  datasetScope: string;
}

export interface ClientConfig {
  flagsmithEnvironmentKey: string;
  geminiConfigured: boolean;
  flagKey: string;
  experimentName: string;
  primaryMetricEvent: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}
