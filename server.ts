import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type {
  AIInsightResult,
  AnalyticsSummary,
  CheckoutVariant,
  ExperimentEventRecord,
  ExperimentEventType,
  TimelinePoint,
  TrafficMode,
  VariantMetrics,
} from './src/types/experiment';

dotenv.config({ path: '.env.local' });
dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const EVENTS_FILE = path.join(DATA_DIR, 'experiment-events.json');

const FLAGSMITH_API_BASE = 'https://api.flagsmith.com/api/v1';
const FLAGSMITH_EDGE_BASE = 'https://edge.api.flagsmith.com/api/v1';
const UPSTREAM_TIMEOUT_MS = 8000;

const VALID_VARIANTS = new Set<CheckoutVariant>(['standard', 'compact']);
const VALID_EVENTS = new Set<ExperimentEventType>([
  'exposure',
  'checkout_started',
  'checkout_completed',
  'checkout_abandoned',
]);
const VALID_MODES = new Set<TrafficMode>(['flagsmith', 'simulated_flagsmith', 'local_preview']);

function ensureStore(): ExperimentEventRecord[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(EVENTS_FILE)) {
      fs.writeFileSync(EVENTS_FILE, JSON.stringify([], null, 2), 'utf-8');
      return [];
    }
    const raw = fs.readFileSync(EVENTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStore(events: ExperimentEventRecord[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${EVENTS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(events, null, 2), 'utf-8');
  fs.renameSync(tmpFile, EVENTS_FILE);
}

function computeVariantMetrics(
  events: ExperimentEventRecord[],
  variant: CheckoutVariant
): VariantMetrics {
  const variantEvents = events.filter((e) => e.variant === variant);
  const exposures = new Set(
    variantEvents.filter((e) => e.eventType === 'exposure').map((e) => e.visitorId)
  ).size;
  const starts = variantEvents.filter((e) => e.eventType === 'checkout_started').length;
  const completions = variantEvents.filter((e) => e.eventType === 'checkout_completed').length;
  const abandonments = variantEvents.filter((e) => e.eventType === 'checkout_abandoned').length;

  const denominator = exposures > 0 ? exposures : starts;
  const completionRate = denominator > 0 ? Number(((completions / denominator) * 100).toFixed(2)) : 0;
  const startToCompleteRate = starts > 0 ? Number(((completions / starts) * 100).toFixed(2)) : 0;

  return {
    variant,
    label: variant === 'standard' ? 'Variant A — Standard' : 'Variant B — Compact',
    fieldsCount: variant === 'standard' ? 6 : 3,
    exposures,
    starts,
    completions,
    abandonments,
    completionRate,
    startToCompleteRate,
  };
}

function buildTimeline(events: ExperimentEventRecord[]): TimelinePoint[] {
  if (events.length === 0) return [];
  const buckets = new Map<string, TimelinePoint>();

  for (const ev of events) {
    if (
      ev.eventType !== 'exposure' &&
      ev.eventType !== 'checkout_started' &&
      ev.eventType !== 'checkout_completed'
    ) {
      continue;
    }
    const d = new Date(ev.timestamp);
    const label = Number.isNaN(d.getTime())
      ? 'Unknown'
      : d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

    const existing = buckets.get(label) ?? {
      bucket: label,
      standardExposures: 0,
      compactExposures: 0,
      standardStarts: 0,
      standardCompletions: 0,
      compactStarts: 0,
      compactCompletions: 0,
    };

    if (ev.variant === 'standard') {
      if (ev.eventType === 'exposure') existing.standardExposures += 1;
      if (ev.eventType === 'checkout_started') existing.standardStarts += 1;
      if (ev.eventType === 'checkout_completed') existing.standardCompletions += 1;
    } else {
      if (ev.eventType === 'exposure') existing.compactExposures += 1;
      if (ev.eventType === 'checkout_started') existing.compactStarts += 1;
      if (ev.eventType === 'checkout_completed') existing.compactCompletions += 1;
    }

    buckets.set(label, existing);
  }

  return Array.from(buckets.values()).slice(-12);
}

function summarizeEvents(events: ExperimentEventRecord[]): AnalyticsSummary {
  const standard = computeVariantMetrics(events, 'standard');
  const compact = computeVariantMetrics(events, 'compact');

  const totalExposures = standard.exposures + compact.exposures;
  const totalStarts = standard.starts + compact.starts;
  const totalCompletions = standard.completions + compact.completions;
  const totalAbandonments = standard.abandonments + compact.abandonments;

  const baseDenominator = totalExposures > 0 ? totalExposures : totalStarts;
  const overallConversionRate =
    baseDenominator > 0 ? Number(((totalCompletions / baseDenominator) * 100).toFixed(2)) : 0;

  let relativeLiftPercent: number | null = null;
  if (standard.completionRate > 0 && (standard.exposures >= 1 || standard.starts >= 1)) {
    relativeLiftPercent = Number(
      (((compact.completionRate - standard.completionRate) / standard.completionRate) * 100).toFixed(1)
    );
  }

  let leadingVariant: CheckoutVariant | 'tie' | 'insufficient_data' = 'insufficient_data';
  if (
    totalCompletions >= 2 &&
    standard.exposures + standard.starts >= 1 &&
    compact.exposures + compact.starts >= 1
  ) {
    if (compact.completionRate > standard.completionRate) {
      leadingVariant = 'compact';
    } else if (standard.completionRate > compact.completionRate) {
      leadingVariant = 'standard';
    } else {
      leadingVariant = 'tie';
    }
  }

  return {
    totalExposures,
    totalStarts,
    totalCompletions,
    totalAbandonments,
    overallConversionRate,
    relativeLiftPercent,
    // Win probability is never fabricated locally; only shown if returned by Flagsmith Warehouse
    winProbability: null,
    leadingVariant,
    standard,
    compact,
    timeline: buildTimeline(events),
    recentEvents: [...events].reverse().slice(0, 60),
  };
}

function getFlagsmithClientKey(): string {
  const key =
    process.env.VITE_FLAGSMITH_ENVIRONMENT_KEY ||
    process.env.NEXT_PUBLIC_FLAGSMITH_ENVIRONMENT_KEY ||
    '';
  return key.trim();
}

function isGeminiConfigured(): boolean {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getFlagsmithOrgToken(): string {
  return (process.env.FLAGSMITH_ORG_API_TOKEN || '').trim();
}

function getFlagsmithProjectId(): string {
  return (process.env.FLAGSMITH_PROJECT_ID || '').trim();
}

function getFlagsmithEnvironmentId(): string {
  return (
    process.env.FLAGSMITH_ENVIRONMENT_ID ||
    process.env.FLAGSMITH_ENVIRONMENT_KEY ||
    ''
  ).trim();
}

function isFlagsmithManagementConfigured(): boolean {
  return Boolean(
    getFlagsmithOrgToken() && getFlagsmithProjectId() && getFlagsmithEnvironmentId()
  );
}

async function fetchJsonUpstream(url: string, init?: RequestInit): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { raw: text.slice(0, 500) };
    }
    return { ok: res.ok, status: res.status, body };
  } finally {
    clearTimeout(timer);
  }
}

function summarizeApiResult(result: unknown): Record<string, unknown> {
  if (result && typeof result === 'object' && 'ok' in (result as Record<string, unknown>)) {
    const r = result as { ok: boolean; status: number; body: unknown };
    return { ok: r.ok, status: r.status, data: r.body };
  }
  return { ok: false, status: 0, data: result };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/config', (_req: Request, res: Response) => {
    res.json({
      flagsmithEnvironmentKey: getFlagsmithClientKey(),
      geminiConfigured: isGeminiConfigured(),
      flagsmithManagement: {
        configured: isFlagsmithManagementConfigured(),
        orgTokenConfigured: Boolean(getFlagsmithOrgToken()),
        projectIdConfigured: Boolean(getFlagsmithProjectId()),
        environmentIdConfigured: Boolean(getFlagsmithEnvironmentId()),
      },
      flagKey: 'checkout_layout',
      experimentName: 'Checkout Friction Optimization',
      primaryMetricEvent: 'checkout_completed',
    });
  });

  /**
   * Public Flags API proxy (documented): GET /api/v1/flags/?environment_key=...
   * Uses only the public client-side environment key — never the org token.
   */
  app.get('/api/flagsmith/flags', async (req: Request, res: Response) => {
    const environmentKey = getFlagsmithClientKey();
    if (!environmentKey) {
      res.status(503).json({ error: 'FLAGSMITH_ENVIRONMENT_KEY_MISSING' });
      return;
    }
    const identifier = typeof req.query.identifier === 'string' ? req.query.identifier : '';
    const params = new URLSearchParams({ environment_key: environmentKey });
    if (identifier) params.set('identifier', identifier.slice(0, 128));

    try {
      const result = await fetchJsonUpstream(`${FLAGSMITH_EDGE_BASE}/flags/?${params.toString()}`);
      res.status(200).json(summarizeApiResult(result));
    } catch (err) {
      res.status(502).json({
        ok: false,
        status: 0,
        error: err instanceof Error ? err.message : 'Flags API request failed',
      });
    }
  });

  /**
   * Management API status probe (documented endpoints only):
   *   GET /api/v1/projects/{id}/environments/
   *   GET /api/v1/environments/{api_key}/experiments/
   *   GET /api/v1/environments/{api_key}/experiments/{id}/results/
   *   GET /api/v1/environments/{api_key}/experiments/{id}/exposures/
   *   GET /api/v1/environments/{api_key}/experiment-metrics/
   *   GET /api/v1/environments/{api_key}/featurestates/
   *   GET /api/v1/environments/{api_key}/warehouse-connections/
   *   GET /api/v1/projects/{id}/segments/
   * The org token stays server-side and is never returned to the client.
   */
  app.get('/api/flagsmith/management', async (_req: Request, res: Response) => {
    const orgToken = getFlagsmithOrgToken();
    const projectId = getFlagsmithProjectId();
    const environmentId = getFlagsmithEnvironmentId();

    if (!orgToken || !projectId || !environmentId) {
      res.json({
        configured: false,
        missing: {
          orgToken: !orgToken,
          projectId: !projectId,
          environmentId: !environmentId,
        },
        checkedAt: new Date().toISOString(),
      });
      return;
    }

    const authHeaders = { Authorization: `Token ${orgToken}` };
    const errors: Record<string, string> = {};
    const out: Record<string, unknown> = {
      configured: true,
      checkedAt: new Date().toISOString(),
    };

    try {
      // 1. Resolve the environment API key for the configured project.
      const envsResult = (await fetchJsonUpstream(
        `${FLAGSMITH_API_BASE}/projects/${encodeURIComponent(projectId)}/environments/`,
        { headers: authHeaders }
      )) as { ok: boolean; status: number; body: unknown };

      if (!envsResult.ok) {
        errors.environments = `HTTP ${envsResult.status}`;
        res.json({ ...out, ok: false, errors });
        return;
      }

      const envList = Array.isArray(envsResult.body) ? envsResult.body : [];
      const envObj = (envList as Array<Record<string, unknown>>).find((e) => {
        const id = String(e.id ?? '');
        const apiKey = String(e.api_key ?? '');
        const name = String(e.name ?? '').toLowerCase();
        const target = environmentId.toLowerCase();
        return (
          id === environmentId ||
          apiKey === environmentId ||
          name === target ||
          apiKey.startsWith(environmentId)
        );
      }) as Record<string, unknown> | undefined;

      if (!envObj) {
        errors.environment = `Environment '${environmentId}' not found in project ${projectId}.`;
        res.json({ ...out, ok: false, errors, environments: envList.length });
        return;
      }

      const envApiKey = String(envObj.api_key ?? '');
      out.environment = {
        id: envObj.id,
        name: envObj.name,
        apiKeyPreview: envApiKey ? `${envApiKey.slice(0, 6)}…` : null,
      };

      const envBase = `${FLAGSMITH_API_BASE}/environments/${encodeURIComponent(envApiKey)}`;

      // 2. Parallel documented GETs.
      const [experiments, metrics, featureStates, warehouse, segments] = await Promise.all([
        fetchJsonUpstream(`${envBase}/experiments/`, { headers: authHeaders }),
        fetchJsonUpstream(`${envBase}/experiment-metrics/`, { headers: authHeaders }),
        fetchJsonUpstream(`${envBase}/featurestates/`, { headers: authHeaders }),
        fetchJsonUpstream(`${envBase}/warehouse-connections/`, { headers: authHeaders }),
        fetchJsonUpstream(
          `${FLAGSMITH_API_BASE}/projects/${encodeURIComponent(projectId)}/segments/`,
          { headers: authHeaders }
        ),
      ]);

      const experimentsBody = (experiments as { body?: unknown }).body;
      const experimentList = Array.isArray(experimentsBody) ? experimentsBody : [];
      out.experiments = experimentList;
      out.metrics = (metrics as { body?: unknown }).body ?? null;
      out.featureStates = (featureStates as { body?: unknown }).body ?? null;
      out.warehouseConnections = (warehouse as { body?: unknown }).body ?? null;
      out.segments = (segments as { body?: unknown }).body ?? null;

      for (const [name, r] of Object.entries({
        experiments,
        metrics,
        featureStates,
        warehouse,
        segments,
      })) {
        const rr = r as { ok: boolean; status: number };
        if (!rr.ok) errors[name] = `HTTP ${rr.status}`;
      }

      // 3. Results + exposures for the first listed experiment (documented endpoints).
      const firstExperiment = experimentList[0] as Record<string, unknown> | undefined;
      if (firstExperiment?.id !== undefined) {
        const expId = encodeURIComponent(String(firstExperiment.id));
        const [results, exposures] = await Promise.all([
          fetchJsonUpstream(`${envBase}/experiments/${expId}/results/`, {
            headers: authHeaders,
          }),
          fetchJsonUpstream(`${envBase}/experiments/${expId}/exposures/`, {
            headers: authHeaders,
          }),
        ]);
        out.experimentResults = (results as { body?: unknown }).body ?? null;
        out.experimentExposures = (exposures as { body?: unknown }).body ?? null;
        for (const [name, r] of Object.entries({ results, exposures })) {
          const rr = r as { ok: boolean; status: number };
          if (!rr.ok) errors[`experiment_${name}`] = `HTTP ${rr.status}`;
        }
      } else {
        out.experimentResults = null;
        out.experimentExposures = null;
        errors.experimentResults = 'No experiments found in this environment.';
      }

      res.json({ ...out, ok: Object.keys(errors).length === 0, errors });
    } catch (err) {
      errors.request = err instanceof Error ? err.message : 'Management API request failed';
      res.json({ ...out, ok: false, errors });
    }
  });

  app.get('/api/events', (req: Request, res: Response) => {
    const scope = String(req.query.scope || 'all');
    const allEvents = ensureStore();

    let filtered = allEvents;
    if (scope === 'live') {
      filtered = allEvents.filter((e) => e.mode === 'flagsmith');
    } else if (scope === 'simulated') {
      filtered = allEvents.filter((e) => e.mode === 'simulated_flagsmith');
    }

    res.json({
      scope,
      summary: summarizeEvents(filtered),
      countsByMode: {
        flagsmith: allEvents.filter((e) => e.mode === 'flagsmith').length,
        simulated_flagsmith: allEvents.filter((e) => e.mode === 'simulated_flagsmith').length,
        local_preview: allEvents.filter((e) => e.mode === 'local_preview').length,
      },
    });
  });

  app.post('/api/events', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const visitorId = typeof body.visitorId === 'string' ? body.visitorId.trim() : '';
    const variant = body.variant as CheckoutVariant;
    const eventType = body.eventType as ExperimentEventType;
    const mode = body.mode as TrafficMode;

    if (!visitorId || visitorId.length > 128) {
      res.status(400).json({ error: 'Valid visitorId is required.' });
      return;
    }
    if (!VALID_VARIANTS.has(variant)) {
      res.status(400).json({ error: 'Invalid checkout variant.' });
      return;
    }
    if (!VALID_EVENTS.has(eventType)) {
      res.status(400).json({ error: 'Invalid experiment eventType.' });
      return;
    }
    if (!VALID_MODES.has(mode)) {
      res.status(400).json({ error: 'Invalid traffic mode.' });
      return;
    }

    const events = ensureStore();

    if (eventType === 'exposure') {
      const alreadyExposed = events.some(
        (e) =>
          e.eventType === 'exposure' &&
          e.visitorId === visitorId &&
          e.variant === variant &&
          e.mode === mode
      );
      if (alreadyExposed) {
        res.json({ deduplicated: true, summary: summarizeEvents(events) });
        return;
      }
    }

    const rawMeta = body.metadata && typeof body.metadata === 'object' ? body.metadata : {};
    const record: ExperimentEventRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      visitorId,
      variant,
      eventType,
      mode,
      timestamp: new Date().toISOString(),
      metadata: {
        orderValue: typeof rawMeta.orderValue === 'number' ? rawMeta.orderValue : undefined,
        fieldsCount: typeof rawMeta.fieldsCount === 'number' ? rawMeta.fieldsCount : undefined,
        durationMs: typeof rawMeta.durationMs === 'number' ? rawMeta.durationMs : undefined,
        inExperiment: typeof rawMeta.inExperiment === 'boolean' ? rawMeta.inExperiment : undefined,
        checkoutType:
          rawMeta.checkoutType === 'account_required' || rawMeta.checkoutType === 'guest'
            ? rawMeta.checkoutType
            : undefined,
      },
    };

    events.push(record);
    const trimmed = events.length > 5000 ? events.slice(-5000) : events;
    saveStore(trimmed);

    res.status(201).json({ recorded: record, summary: summarizeEvents(trimmed) });
  });

  app.post('/api/events/reset', (req: Request, res: Response) => {
    const mode = req.body?.mode as TrafficMode | undefined;
    if (mode && VALID_MODES.has(mode)) {
      const remaining = ensureStore().filter((e) => e.mode !== mode);
      saveStore(remaining);
      res.json({ cleared: mode, remaining: remaining.length });
      return;
    }
    saveStore([]);
    res.json({ cleared: 'all', remaining: 0 });
  });

  app.post('/api/insights', async (req: Request, res: Response) => {
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'GEMINI_API_KEY_NOT_CONFIGURED',
        message:
          'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Secrets or .env.local to enable AI analysis.',
      });
      return;
    }

    const summary = req.body?.summary as AnalyticsSummary | undefined;
    const datasetScope =
      typeof req.body?.datasetScope === 'string' ? req.body.datasetScope : 'Recorded Traffic';

    if (!summary || !summary.standard || !summary.compact) {
      res.status(400).json({ error: 'Valid experiment summary metrics are required.' });
      return;
    }

    const totalTraffic = summary.totalExposures + summary.totalStarts;
    const hasEnoughForComparison =
      summary.standard.exposures >= 10 &&
      summary.compact.exposures >= 10 &&
      summary.totalCompletions >= 5;

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `Analyze the following real A/B checkout experimentation dataset for ConvertX AI.

Experiment Name: Checkout Friction Optimization
Feature Flag: checkout_layout
Hypothesis: A simplified three-field guest checkout (Variant B - Compact) will achieve a higher checkout completion rate than a traditional six-field account-based checkout (Variant A - Standard).
Product: Everyday Sneakers (INR 2,499)
Primary Metric: checkout_completed (Occurrence, Increase)
Dataset Scope: ${datasetScope}

Observed Metrics:
- Total Exposures: ${summary.totalExposures}
- Total Checkout Starts: ${summary.totalStarts}
- Total Completed Checkouts (checkout_completed): ${summary.totalCompletions}
- Total Abandoned Checkouts (checkout_abandoned): ${summary.totalAbandonments}
- Overall Completion Rate: ${summary.overallConversionRate}%

Variant A (Standard, 6 form fields + mandatory account registration):
- Exposures: ${summary.standard.exposures}
- Checkout Starts: ${summary.standard.starts}
- Completed Checkouts: ${summary.standard.completions}
- Abandonments: ${summary.standard.abandonments}
- Completion Rate: ${summary.standard.completionRate}%

Variant B (Compact, 3 form fields + guest checkout):
- Exposures: ${summary.compact.exposures}
- Checkout Starts: ${summary.compact.starts}
- Completed Checkouts: ${summary.compact.completions}
- Abandonments: ${summary.compact.abandonments}
- Completion Rate: ${summary.compact.completionRate}%

Strict Integrity Rules:
1. NEVER invent or fabricate a winning variant. If total traffic is low (${totalTraffic} total exposures/starts) or either variant has fewer than 10 exposures or total completions < 5 (sufficient=${hasEnoughForComparison}), you MUST set betterPerformingVariant to "insufficient_data" and dataSufficiencyStatus to "insufficient" (or "directional" if between 5-19 total exposures with clear activity), and explicitly explain that more Flagsmith experiment traffic is needed before calling a winner.
2. Base every percentage and count strictly on the numbers provided above.
3. Provide concrete, e-commerce checkout UX insights explaining form-field friction, mandatory account creation friction, potential drop-off reasons, and practical next tests.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a senior experimentation statistician and e-commerce conversion optimization engineer. Be precise, analytical, concise, and strictly faithful to the provided experiment data.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              experimentSummary: {
                type: Type.STRING,
                description: 'Concise overview of the experiment hypothesis and observed state.',
              },
              dataSufficiencyStatus: {
                type: Type.STRING,
                description: 'Must be one of: insufficient, directional, sufficient',
              },
              betterPerformingVariant: {
                type: Type.STRING,
                description: 'Must be one of: standard, compact, insufficient_data',
              },
              conversionDifferences: {
                type: Type.STRING,
                description: 'Exact quantitative comparison between Variant A (6 fields + account) and Variant B (3 fields + guest).',
              },
              potentialFrictionReasons: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3-4 concrete reasons explaining observed checkout friction or drop-off.',
              },
              optimizationRecommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3-4 actionable checkout UX or instrumentation recommendations.',
              },
              suggestedNextExperiment: {
                type: Type.STRING,
                description: 'One concrete follow-up A/B test hypothesis.',
              },
            },
            required: [
              'experimentSummary',
              'dataSufficiencyStatus',
              'betterPerformingVariant',
              'conversionDifferences',
              'potentialFrictionReasons',
              'optimizationRecommendations',
              'suggestedNextExperiment',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());

      const safeBetterVariant =
        !hasEnoughForComparison ||
        !['standard', 'compact', 'insufficient_data'].includes(parsed.betterPerformingVariant)
          ? 'insufficient_data'
          : parsed.betterPerformingVariant;

      const safeSufficiency = !hasEnoughForComparison
        ? totalTraffic > 0
          ? 'directional'
          : 'insufficient'
        : ['insufficient', 'directional', 'sufficient'].includes(parsed.dataSufficiencyStatus)
        ? parsed.dataSufficiencyStatus
        : 'sufficient';

      const result: AIInsightResult = {
        experimentSummary: String(parsed.experimentSummary || ''),
        dataSufficiencyStatus: safeSufficiency,
        betterPerformingVariant: safeBetterVariant,
        conversionDifferences: String(parsed.conversionDifferences || ''),
        potentialFrictionReasons: Array.isArray(parsed.potentialFrictionReasons)
          ? parsed.potentialFrictionReasons.map(String)
          : [],
        optimizationRecommendations: Array.isArray(parsed.optimizationRecommendations)
          ? parsed.optimizationRecommendations.map(String)
          : [],
        suggestedNextExperiment: String(parsed.suggestedNextExperiment || ''),
        analyzedAt: new Date().toISOString(),
        datasetScope,
      };

      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate Gemini AI insights.';
      res.status(502).json({
        error: 'GEMINI_REQUEST_FAILED',
        message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ConvertX AI running on http://localhost:${PORT}`);
  });
}

startServer();
