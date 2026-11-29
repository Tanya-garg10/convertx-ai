# ConvertX AI

> **Turn Every Checkout Into a Conversion Opportunity.**  
> Built for **Toggle Wars – The Flagsmith Experimentation Hackathon 2026** by WeMakeDevs · **Track 01 – Test Something Real**.

[![Flagsmith](https://img.shields.io/badge/Flagsmith-Experimentation-blue)](https://www.flagsmith.com)
[![Gemini](https://img.shields.io/badge/Gemini-AI%20Insights-4285F4)](https://ai.google.dev)

## 1. Introduction

ConvertX AI is an AI-powered e-commerce conversion optimization platform that uses real Flagsmith Experimentation to test checkout experiences, capture verified visitor exposures and conversions, visualize funnel performance, and generate actionable friction insights via Google Gemini.

## 2. Problem Statement

Online stores lose ready-to-buy shoppers during the final checkout step because of:
- Long, six-field checkout forms that create mobile typing fatigue.
- Mandatory account registration gates before completing a purchase.
- Unmeasured checkout redesigns shipped without controlled A/B testing.

## 3. Solution

ConvertX AI distributes visitors across two checkout variations for the same product (**Everyday Sneakers – ₹2,499**) using **Flagsmith Experimentation**:
- **Variant A – Standard Checkout (Control):** 6 form fields (Full Name, Email Address, Phone Number, Address, City, Postal Code) + mandatory account registration.
- **Variant B – Compact Checkout (Variation):** 3 essential fields (Full Name, Phone Number, Delivery Address) + frictionless guest checkout.

## 4. Key Features

- **Landing Page:** Clear value proposition, problem/solution framing, workflow walkthrough, and experiment preview.
- **Dashboard Overview:** Visitors exposed, checkout starts, completed checkouts, conversion trend chart, variant comparison, and searchable event activity.
- **Experiment Lab:** Hypothesis, variation breakdown, traffic split, Flagsmith CLI guide, and an isolated **Simulated Traffic** runner using `@flagsmith/flagsmith`.
- **Checkout Preview:** Live Flagsmith flag-gated checkout forms for **Everyday Sneakers – ₹2,499** with input validation, order summary, and demo confirmation receipts.
- **Analytics & Results:** 4 Recharts visualizations (Conversion rate comparison, Visitors over time, Completed vs Abandoned checkouts, Variant performance) plus honest statistical status.
- **AI Conversion Insights:** Server-side Gemini (`gemini-4-hydrogen`) analysis that refuses to fabricate winners on insufficient data — gated by the `ai_insights_enabled` flag.
- **Experiment History & Settings:** Searchable experiment log, toast feedback, confirmation dialogs, and read-only integration diagnostics.
- **Flagsmith Integration Center:** Live dashboard for all Flagsmith capabilities — feature flags, experiment status, segment targeting, remote config, API status, and event monitoring.

## 4a. Flagsmith Feature Flags

All flags are evaluated at runtime by the official SDK — none are decorative:

| Flag | Type | Controls |
| :--- | :--- | :--- |
| `checkout_layout` | Multivariate experiment | Primary A/B: `control`/`standard` (6 fields + account) vs `compact` (3 fields + guest) |
| `ai_insights_enabled` | Release | Gemini analysis in AI Insights view |
| `advanced_analytics_enabled` | Release | Advanced funnel/abandonment charts in Analytics |
| `checkout_preview_enabled` | Release | Access to the live checkout experiment surface |
| `returning_customer_banner_enabled` | Release | Welcome-back banner for `customer_type=returning` segment |
| `demo_traffic_simulator_enabled` | Release | Simulated traffic runner in Experiment Lab |
| `checkout_ui_config` | Remote config | JSON: `button_label`, `shipping_message`, `show_delivery_estimate`, `show_trust_message`, `checkout_reassurance_text`, `support_contact_enabled` |

## 4b. Segments & Visitor Traits

The app pushes identity traits via `flagsmith.setTraits()` on init and on demand:

| Trait | Source |
| :--- | :--- |
| `customer_type` | `new` / `returning` (editable in Integration Center; `?cx_tester=1` marks internal QA) |
| `is_internal_tester` | Boolean trait for QA segment overrides |
| `device_type` | Auto-detected (`mobile` / `desktop` / `tablet`) |
| `order_count` | Numeric trait (editable in Integration Center) |

Create these segments in Flagsmith to activate targeting:

- **New Customers** — `customer_type = new`
- **Returning Customers** — `customer_type = returning` → override `returning_customer_banner_enabled`
- **Internal QA Users** — `is_internal_tester = true` → overrides on QA-only flags

> Traits are targeting inputs only — never used for authorization. No segment overrides are applied to `checkout_layout`, keeping the primary experiment allocation clean.

## 4c. Flagsmith APIs Used

- **Public Flags API** (`edge.api.flagsmith.com/api/v1/flags/`) — consumed by the browser SDK and proxied read-only at `GET /api/flagsmith/flags`.
- **Management API** (`api.flagsmith.com/api/v1`) — server-side only via `GET /api/flagsmith/management`, using documented endpoints: environments, experiments, experiment results/exposures, experiment metrics, featurestates, warehouse connections, and segments. Requires `FLAGSMITH_ORG_API_TOKEN`, `FLAGSMITH_PROJECT_ID`, `FLAGSMITH_ENVIRONMENT_ID` in `.env.local` — the token is never sent to the browser.

## 5. Architecture

```text
Browser (React + Vite + Tailwind + Recharts + @flagsmith/flagsmith@^12.4.0)
  ├── FlagsmithProvider + useExperiment('checkout_layout')
  ├── useFlags() — 6 release/remote-config flags evaluated live
  ├── Persistent UUID Visitor Identity (localStorage -> flagsmith.identify)
  ├── Visitor Traits via flagsmith.setTraits() (Segments targeting)
  ├── Remote Config checkout_ui_config -> checkout UI copy/toggles
  ├── Event Flushing (checkout_started, checkout_completed, checkout_abandoned)
  └── Express Server (server.ts on port 3000, PORT env override supported)
        ├── GET  /api/config                    (non-secret client config & health flags)
        ├── GET  /api/events                    (scope-filtered telemetry & funnel aggregation)
        ├── POST /api/events                    (validated server-side event persistence)
        ├── POST /api/insights                  (server-side @google/genai structured analysis)
        ├── GET  /api/flagsmith/flags           (public Flags API proxy, env key only)
        └── GET  /api/flagsmith/management      (Management API status: envs, experiments,
                                                 results, metrics, featurestates, warehouse,
                                                 segments — org token stays server-side)
```

## 6. Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts
- **Experimentation:** Flagsmith Cloud, `@flagsmith/flagsmith` (`^12.4.0`)
- **AI:** Google Gemini API (`@google/genai`, `gemini-4-hydrogen`) via server-side route
- **Backend:** Express (`server.ts`) + Vite middleware

## 7. How Flagsmith Is Used

1. **SDK Initialization:** Initialized in `src/lib/flagsmithClient.ts` with `enableEvents: true` and `cacheFlags: false`.
2. **Persistent Visitor Identity:** Each visitor receives a UUID persisted in `localStorage` and passed to `flagsmith.identify(visitorId)` before evaluating flags.
3. **Experiment-Aware Evaluation:** `CheckoutPreview` evaluates `checkout_layout` using `useExperiment('checkout_layout')` and waits for the Flagsmith flag to load before displaying Variant A (`control`/`standard`) or Variant B (`compact`).
4. **Exposure & Conversion Attribution:** Exposures (`$flag_exposure`) and conversions (`checkout_completed`) share the exact same visitor UUID.
5. **Lifecycle Flushing:** `flagsmith.flushEvents()` runs immediately on order completion/abandonment and on `pagehide` / `beforeunload` / `visibilitychange`.
6. **Segments & Traits:** `customer_type`, `is_internal_tester`, `device_type`, `order_count` are pushed via `flagsmith.setTraits()` for segment-based targeting.
7. **Remote Config:** `checkout_ui_config` JSON drives CTA label, shipping message, delivery estimate, trust/reassurance text, and support-contact visibility without redeploys.

## 8. Installation Instructions

```bash
bun install   # or: npm install
```

## 9. Environment Variable Setup

Copy `.env.example` to `.env.local` (or configure in AI Studio **Settings → Secrets**):

```env
VITE_FLAGSMITH_ENVIRONMENT_KEY=your_flagsmith_client_environment_key
# (NEXT_PUBLIC_FLAGSMITH_ENVIRONMENT_KEY is also accepted by /api/config)
GEMINI_API_KEY=your_gemini_api_key
APP_URL=http://localhost:3000
PORT=3000

# Optional — Flagsmith Management API (server-side only, powers Integration Center §F)
FLAGSMITH_ORG_API_TOKEN=your_organisation_api_token
FLAGSMITH_PROJECT_ID=your_numeric_project_id
FLAGSMITH_ENVIRONMENT_ID=your_environment_id_or_api_key
```

> `APP_URL` is used for self-referential links and API endpoints; AI Studio injects it automatically at runtime.

> Never commit `.env.local` or Flagsmith Management API tokens. `.gitignore` excludes `.env*` and `data/`.

## 10. Flagsmith Cloud & Experiment Configuration

1. Sign in to [Flagsmith Cloud](https://app.flagsmith.com) and create a project named **ConvertX AI**.
2. Open **Environment Settings** and copy the **Client-side Environment Key** into `VITE_FLAGSMITH_ENVIRONMENT_KEY`.
3. Connect a Warehouse under **Environment Settings → Warehouse** (enable the **Flagsmith Managed Warehouse**). See [Connect a Warehouse](https://docs.flagsmith.com/experimentation/connect-a-warehouse).
4. Create a multivariate feature flag named `checkout_layout` with unique variation keys:
   - Control: `control` or `standard` (50%)
   - Variation: `compact` (50%)
5. Create a metric named **Checkout Completed**:
   - Event name: `checkout_completed`
   - Aggregation: `occurrence`
   - Expected direction: `up` (Increase)
6. Create and start the experiment **Checkout Friction Optimization** linking `checkout_layout` and `Checkout Completed` with a 50/50 split.
7. **Release flags:** create `ai_insights_enabled`, `advanced_analytics_enabled`, `checkout_preview_enabled`, `returning_customer_banner_enabled`, `demo_traffic_simulator_enabled` (boolean, enabled by default).
8. **Remote config:** create `checkout_ui_config` with JSON value:
   ```json
   {
     "button_label": "Complete Order",
     "shipping_message": "Free delivery on orders above ₹1,999",
     "show_delivery_estimate": true,
     "show_trust_message": true,
     "checkout_reassurance_text": "Secure and simple checkout",
     "support_contact_enabled": true
   }
   ```
9. **Segments:** create *New Customers* (`customer_type = new`), *Returning Customers* (`customer_type = returning`), *Internal QA Users* (`is_internal_tester = true`). Add segment overrides on the release flags only — never on `checkout_layout`.

### Flagsmith CLI v2 Quick Reference

```bash
npm install -g flagsmith
flagsmith --version   # verify CLI v2+
flagsmith login       # authenticate in your own terminal
flagsmith login --help
```

Use the CLI to verify project/environment configuration after dashboard setup. The app itself uses the JS SDK + Management API — the CLI is a configuration/verification tool, not a runtime dependency.

## 11. Event Tracking Reference

| Event Name | Trigger | Purpose |
| :--- | :--- | :--- |
| `$flag_exposure` | Automatic via `useExperiment('checkout_layout')` | Attributes visitor exposure to Control or Variation |
| `checkout_started` | First focus/input inside checkout form | Measures checkout engagement rate |
| `checkout_completed` | Valid demo order submission (**Primary Metric**) | Measures checkout conversion rate |
| `checkout_abandoned` | Clicking **Simulate Abandonment** | Tracks drop-off without counting a purchase |

## 12. Gemini AI Integration

`POST /api/insights` sends observed variant metrics to `gemini-4-hydrogen` on the server using a strict JSON `responseSchema`. When total exposures/completions are below sufficiency thresholds, the server enforces `betterPerformingVariant: "insufficient_data"` so results are never fabricated.

## 13. Local Development

```bash
npm run dev          # PORT env var overrides the default 3000
# Type-check only: npm run lint
```

Visit `http://localhost:3000` (or your `PORT`).

## 14. Build & Production Start

```bash
npm run build
npm run start
```
