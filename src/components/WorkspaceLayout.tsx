import React, { useState } from 'react';
import {
  BarChart3,
  Clock,
  FlaskConical,
  LayoutDashboard,
  Menu,
  Settings,
  ShoppingBag,
  Sparkles,
  X,
  ArrowLeft,
  Blocks,
} from 'lucide-react';
import type { AppRoute } from './LandingPage';

interface WorkspaceLayoutProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  flagsmithConnected: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppRoute; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'lab', label: 'Experiment Lab', icon: FlaskConical },
  { id: 'checkout', label: 'Checkout Preview', icon: ShoppingBag },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'insights', label: 'AI Insights', icon: Sparkles },
  { id: 'history', label: 'Experiment History', icon: Clock },
  { id: 'integration', label: 'Flagsmith Center', icon: Blocks },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  landing: 'Landing',
  overview: 'Dashboard Overview',
  lab: 'Experiment Lab',
  checkout: 'Checkout Preview',
  analytics: 'Analytics',
  insights: 'AI Insights',
  history: 'Experiment History',
  integration: 'Flagsmith Integration Center',
  settings: 'Settings',
};

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  currentRoute,
  onNavigate,
  flagsmithConnected,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (route: AppRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-slate-900 flex">
      {/* Desktop Sidebar (240px) */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/90">
        <div className="h-16 px-6 flex items-center border-b border-slate-200/80">
          <button
            type="button"
            onClick={() => handleSelect('landing')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap cursor-pointer"
          >
            ConvertX AI
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/80 space-y-3">
          <div className="text-xs text-slate-500 space-y-1">
            <p className="font-medium text-slate-700">
              {flagsmithConnected ? 'Flagsmith SDK Active' : 'Local Preview Mode'}
            </p>
            <p className="font-mono text-[11px] text-slate-500 truncate">
              Flag: checkout_layout
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleSelect('landing')}
            className="w-full flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 py-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Landing
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white border-r border-slate-200 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/80">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">
                ConvertX AI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = currentRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => handleSelect('landing')}
                className="flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Landing
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-[#FAF9F7]/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">ConvertX AI</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-medium text-slate-900 truncate">
                {ROUTE_TITLES[currentRoute]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500">
              {flagsmithConnected ? 'Flagsmith Connected' : 'Local Preview Mode'}
            </span>
            {currentRoute !== 'checkout' && (
              <button
                type="button"
                onClick={() => handleSelect('checkout')}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Checkout Preview
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
