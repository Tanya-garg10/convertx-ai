# ConvertX AI

> **Turn Every Checkout Into a Conversion Opportunity.**  
> Built for **Toggle Wars – The Flagsmith Experimentation Hackathon 2026** by WeMakeDevs · **Track 01 – Test Something Real**.

[![Flagsmith](https://img.shields.io/badge/Flagsmith-Experimentation-blue)](https://www.flagsmith.com)
[![Gemini](https://img.shields.io/badge/Gemini-AI%20Insights-4285F4)](https://ai.google.dev)

---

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
- **AI Conversion Insights:** Server-side Gemini (`gemini-4-hydrogen`) analysis that refuses to fabricate winners on insufficient data.
- **Experiment History & Settings:** Searchable experiment log, toast feedback, confirmation dialogs, and read-only integration diagnostics.

## 5. Architecture

```text
Browser (React + Vite + Tailwind + Recharts + @flagsmith/flagsmith@^12.4.0)
  ├── FlagsmithProvider + useExperiment('checkout_layout')
  ├── Persistent UUID Visitor Identity (localStorage -> flagsmith.identify)
  ├── Event Flushing (checkout_started, checkout_completed, checkout_abandoned)
  └── Express Server (server.ts on port 3000)
        ├── GET  /api/config     (non-secret client config & health flags)
        ├── GET  /api/events     (scope-filtered telemetry & funnel aggregation)
        ├── POST /api/events     (validated server-side event persistence)
        └── POST /api/insights   (server-side @google/genai structured analysis)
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

### Flagsmith CLI v2 Quick Reference

```bash
npm install -g flagsmith
flagsmith login
```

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
npm run dev
# Type-check only: npm run lint
```

Visit `http://localhost:3000`.

## 14. Build & Production Start

```bash
npm run build
npm run start
```

## 15. Repository

Source: [github.com/Tanya-garg10/convertx-ai](https://github.com/Tanya-garg10/convertx-ai)
