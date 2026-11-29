import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  FlaskConical,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';

export type AppRoute =
  | 'landing'
  | 'overview'
  | 'lab'
  | 'checkout'
  | 'analytics'
  | 'insights'
  | 'history'
  | 'integration'
  | 'settings';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  flagsmithConnected: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  flagsmithConnected,
}) => {
  return (
    <div className="min-h-screen bg-[#FAF9F7] text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF9F7]/95 backdrop-blur-sm border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ConvertX AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#problem-solution" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Problem & Solution
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#experiment-preview" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Checkout Test
            </a>
            <button
              type="button"
              onClick={() => onNavigate('checkout')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Live Preview
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer"
            >
              Explore Dashboard
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-indigo-700 mb-4">
                Turn Every Checkout Into a Conversion Opportunity · Track 01: Test Something Real
              </p>

              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance] mb-6">
                Optimize Every Click. Convert More Customers.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
                Experiment, analyze, and discover checkout experiences that turn more visitors into
                customers. Powered by Flagsmith Experimentation and Gemini conversion diagnostics.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('overview')}
                  className="px-5 py-3 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore Dashboard
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#how-it-works"
                  className="px-5 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  See How It Works
                </a>
              </div>

              <div className="mt-10 pt-6 border-t border-slate-200/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                <span>Flag: <strong className="font-mono text-slate-800">checkout_layout</strong></span>
                <span aria-hidden="true">·</span>
                <span>Metric: <strong className="font-mono text-slate-800">checkout_completed</strong></span>
                <span aria-hidden="true">·</span>
                <span>
                  Status:{' '}
                  <strong className={flagsmithConnected ? 'text-emerald-700' : 'text-amber-700'}>
                    {flagsmithConnected ? 'Flagsmith Connected' : 'Awaiting Flagsmith Env Key'}
                  </strong>
                </span>
              </div>
            </div>

            {/* Product Dashboard Preview Card */}
            <div className="lg:col-span-5 flex">
              <div className="w-full bg-white border border-slate-200/90 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div>
                      <p className="text-xs text-slate-500">ConvertX AI Workspace Preview</p>
                      <h2 className="font-display text-base font-semibold text-slate-900 mt-0.5">
                        Checkout Friction Optimization
                      </h2>
                    </div>
                    <span className="text-xs font-mono text-indigo-700">50 / 50 Split</span>
                  </div>

                  <div className="mt-5 space-y-4">
                    <div className="p-4 rounded-xl bg-slate-50/90 border border-slate-200/70">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                        <span>Variant A · Control</span>
                        <span className="font-mono tabular-nums text-slate-700">6 fields + Account</span>
                      </div>
                      <p className="text-sm font-medium text-slate-900">Standard Account Checkout</p>
                      <p className="text-xs text-slate-600 mt-1">
                        Name, Email, Phone, Address, City, Postal Code + mandatory registration
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200/80">
                      <div className="flex items-center justify-between text-xs text-indigo-700 mb-1.5">
                        <span>Variant B · Variation</span>
                        <span className="font-mono tabular-nums">3 fields · Guest</span>
                      </div>
                      <p className="text-sm font-medium text-slate-900">Compact Guest Checkout</p>
                      <p className="text-xs text-slate-600 mt-1">
                        Full Name, Phone Number, Delivery Address — no mandatory account creation
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Product: Everyday Sneakers · ₹2,499</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('checkout')}
                    className="font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    Open Live Checkout →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem & Solution */}
        <section id="problem-solution" className="border-t border-slate-200/80 bg-white">
          <div className="max-w-6xl mx-auto px-6 py-20 grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-6 space-y-4">
              <p className="text-xs font-medium text-rose-700">The Checkout Drop-Off Problem</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Why online stores lose ready-to-buy shoppers at the final step.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                High cart abandonment rarely comes from lack of intent. Lengthy forms, mandatory
                account registration gates, redundant address inputs, and unmeasured checkout flows
                quietly erode revenue every day.
              </p>
              <ul className="space-y-2 text-sm text-slate-700 pt-2">
                <li>· Long, six-field checkout forms increase mobile typing fatigue</li>
                <li>· Mandatory account registration blocks first-time guest buyers</li>
                <li>· Teams ship checkout redesigns without controlled A/B telemetry</li>
              </ul>
            </div>

            <div className="lg:col-span-6 space-y-4 bg-[#FAF9F7] border border-slate-200/80 rounded-2xl p-6 sm:p-8">
              <p className="text-xs font-medium text-indigo-700">The ConvertX AI Solution</p>
              <h3 className="font-display text-xl font-bold text-slate-900">
                Controlled Flagsmith experiments paired with Gemini friction diagnostics.
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                ConvertX AI routes visitors through Flagsmith feature flags using persistent UUID
                identities, records exact exposures and <span className="font-mono text-xs text-slate-900">checkout_completed</span>{' '}
                conversions, and feeds verified experiment outcomes to Gemini for structured recommendations.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('lab')}
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Inspect Experiment Lab <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* How ConvertX AI Works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-indigo-700 mb-2">How ConvertX AI Works</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              From visitor arrival to verified AI conversion guidance.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
              <p className="text-xs font-mono text-slate-400 mb-2">01.</p>
              <h3 className="font-display text-lg font-semibold text-slate-900 mb-2">
                Identify & Assign via Flagsmith
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every visitor receives a persistent UUID before calling{' '}
                <span className="font-mono text-xs text-slate-900">useExperiment('checkout_layout')</span>.
                No layout renders until Flagsmith resolves the assigned variant.
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
              <p className="text-xs font-mono text-slate-400 mb-2">02.</p>
              <h3 className="font-display text-lg font-semibold text-slate-900 mb-2">
                Measure Exposures & Purchases
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Exposures, <span className="font-mono text-xs text-slate-900">checkout_started</span>,{' '}
                <span className="font-mono text-xs text-slate-900">checkout_completed</span>, and{' '}
                <span className="font-mono text-xs text-slate-900">checkout_abandoned</span> flush reliably
                under the exact same visitor identity.
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
              <p className="text-xs font-mono text-slate-400 mb-2">03.</p>
              <h3 className="font-display text-lg font-semibold text-slate-900 mb-2">
                Synthesize Insights with Gemini
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                A server-side Gemini endpoint reviews real conversion differences, refuses to invent
                a winner on low traffic, and recommends concrete next checkout tests.
              </p>
            </div>
          </div>
        </section>

        {/* Checkout Experiment Preview + Capabilities */}
        <section id="experiment-preview" className="border-t border-slate-200/80 bg-white">
          <div className="max-w-6xl mx-auto px-6 py-20 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-indigo-700 mb-2">Checkout Experiment Preview</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-4">
                  Everyday Sneakers · ₹2,499 across two controlled flows.
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  Both variations sell the exact same pair of Everyday Sneakers at ₹2,499 with free
                  shipping. Only form length and mandatory account registration differ.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('checkout')}
                  className="px-4 py-2.5 text-sm font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100/70 transition-colors cursor-pointer"
                >
                  Launch Checkout Preview
                </button>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="bg-[#FAF9F7] border border-slate-200/90 rounded-2xl p-6">
                  <p className="text-xs text-slate-500 mb-1">Variant A · Control (Account Required)</p>
                  <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">
                    Standard Checkout · 6 Fields
                  </h3>
                  <ul className="space-y-2 text-sm text-slate-600">
                    <li>01. Full Name</li>
                    <li>02. Email Address</li>
                    <li>03. Phone Number</li>
                    <li>04. Address</li>
                    <li>05. City</li>
                    <li>06. Postal Code</li>
                    <li className="pt-2 text-xs font-medium text-slate-800 border-t border-slate-200/70">
                      + Mandatory Account Registration
                    </li>
                  </ul>
                </div>

                <div className="bg-indigo-50/40 border border-indigo-200 rounded-2xl p-6">
                  <p className="text-xs text-indigo-700 mb-1">Variant B · Variation (Guest Flow)</p>
                  <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">
                    Compact Checkout · 3 Fields
                  </h3>
                  <ul className="space-y-2 text-sm text-slate-700">
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-indigo-600 shrink-0" /> Full Name
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-indigo-600 shrink-0" /> Phone Number
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-indigo-600 shrink-0" /> Delivery Address
                    </li>
                    <li className="pt-2 text-xs font-medium text-indigo-800 border-t border-indigo-200/70">
                      Guest Checkout Enabled — Zero Account Gate
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Key Platform Capabilities */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-12 border-t border-slate-200/80">
              <div>
                <FlaskConical className="w-5 h-5 text-indigo-600 mb-3" />
                <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
                  Real Flagsmith Engine
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Powered by @flagsmith/flagsmith with event buffering and lifecycle flushing.
                </p>
              </div>
              <div>
                <UserCheck className="w-5 h-5 text-indigo-600 mb-3" />
                <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
                  Simulated SDK Runner
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Safely test multiple unique UUID identities through isolated Flagsmith instances.
                </p>
              </div>
              <div>
                <BarChart3 className="w-5 h-5 text-indigo-600 mb-3" />
                <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
                  4-Chart Funnel Telemetry
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Compare conversion rates, timeline volume, abandonments, and variant performance.
                </p>
              </div>
              <div>
                <Sparkles className="w-5 h-5 text-indigo-600 mb-3" />
                <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
                  Gemini Friction Insights
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Server-side AI insights that respect sample-size sufficiency thresholds.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-[#FAF9F7]">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-400" />
            <span>ConvertX AI · Toggle Wars Flagsmith Hackathon 2026 · Track 01</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('lab')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Experiment Lab
            </button>
            <button
              type="button"
              onClick={() => onNavigate('checkout')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Checkout Preview
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Settings
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
