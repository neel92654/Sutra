import React, { useState } from 'react';
import {
  Bell,
  ChartNoAxesCombined,
  Database,
  GitCompareArrows,
  HelpCircle,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { DEMO_USER } from '../data/sutraData';
import type { ScreenId } from '../types';
import { SutraLogo } from './SutraLogo';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const WORKSPACE_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'ask', label: 'Ask Sutra', icon: Search },
  { id: 'compare', label: 'Compare Data', icon: GitCompareArrows },
  { id: 'reports', label: 'Reports & Insights', icon: ChartNoAxesCombined },
  { id: 'sources', label: 'Data Sources', icon: Database },
];

const FOOTER_NAV: NavItem[] = [
  { id: 'help', label: 'Help & Support', icon: HelpCircle },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const SCREEN_META: Record<ScreenId, { title: string; parent?: string }> = {
  dashboard: { title: 'Overview' },
  ask: { title: 'Ask Sutra' },
  results: { title: 'Query Results', parent: 'Ask Sutra' },
  source: { title: 'Source Details', parent: 'Query Results' },
  compare: { title: 'Compare Data' },
  discrepancy: { title: 'Discrepancy Details', parent: 'Compare Data' },
  reports: { title: 'Reports & Insights' },
  sources: { title: 'Data Sources' },
  help: { title: 'Help & Support' },
  settings: { title: 'Settings' },
  profile: { title: 'User Profile' },
};

export function AppShell({
  activeScreen,
  onNavigate,
  openIssueCount,
  children,
}: {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  openIssueCount: number;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const highlightId: ScreenId =
    activeScreen === 'results' || activeScreen === 'source'
      ? 'ask'
      : activeScreen === 'discrepancy'
      ? 'compare'
      : activeScreen;

  const handleSelect = (id: ScreenId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const renderSidebar = (isMobile = false) => {
    const narrow = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col justify-between bg-white">
        {/* Top: Brand Identity + Workspace Nav */}
        <div>
          <div
            className={`flex h-16 items-center border-b border-[#D7E0E8] ${
              narrow ? 'justify-center px-2' : 'justify-between px-4'
            }`}
          >
            <button
              type="button"
              onClick={() => handleSelect('dashboard')}
              className="flex items-center rounded-md py-1 text-left transition-opacity hover:opacity-90"
              title="Sutra — Financial Intelligence"
              aria-label="Sutra home"
            >
              <SutraLogo compact={narrow} size={26} />
            </button>

            {isMobile ? (
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-[#475569] transition-colors hover:bg-[#F5F7FA] hover:text-[#123B52]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            ) : !narrow ? (
              <button
                type="button"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                onClick={() => setCollapsed(true)}
                className="rounded-md p-1 text-[#475569] transition-colors hover:bg-[#F5F7FA] hover:text-[#123B52]"
              >
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
              </button>
            ) : null}
          </div>

          {narrow && (
            <div className="flex justify-center pt-2.5">
              <button
                type="button"
                aria-label="Expand sidebar"
                title="Expand sidebar"
                onClick={() => setCollapsed(false)}
                className="rounded-md p-1.5 text-[#475569] transition-colors hover:bg-[#F5F7FA] hover:text-[#123B52]"
              >
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {/* Primary WORKSPACE navigation */}
          <nav aria-label="Workspace navigation" className="mt-4 px-2.5">
            {!narrow && (
              <div className="px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#475569]">
                Workspace
              </div>
            )}
            <div className="space-y-0.5">
              {WORKSPACE_NAV.map((item) => {
                const Icon = item.icon;
                const active = highlightId === item.id;
                const badge =
                  item.id === 'compare' && openIssueCount > 0 ? openIssueCount : undefined;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={narrow ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handleSelect(item.id)}
                    className={`relative flex w-full items-center rounded-md py-2 text-[13.5px] transition-colors ${
                      narrow ? 'justify-center px-2' : 'justify-between px-2.5'
                    } ${
                      active
                        ? 'bg-[#E6F2F2] font-semibold text-[#0F5B66]'
                        : 'font-medium text-[#172B3A] hover:bg-[#F5F7FA] hover:text-[#123B52]'
                    }`}
                  >
                    {/* Restrained left active indicator */}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-1.5 left-0 top-1.5 w-[2.5px] rounded-r bg-[#0F5B66]"
                      />
                    )}
                    <span className="flex items-center gap-2.5">
                      <Icon
                        strokeWidth={active ? 2 : 1.75}
                        className={`h-[17px] w-[17px] shrink-0 ${
                          active ? 'text-[#0F5B66]' : 'text-[#475569]'
                        }`}
                      />
                      {!narrow && <span className="truncate">{item.label}</span>}
                    </span>
                    {!narrow && badge !== undefined && (
                      <span
                        aria-label={`${badge} pending differences`}
                        className={`tabular-nums inline-flex h-5 min-w-5 items-center justify-center rounded border px-1.5 text-[11px] font-semibold ${
                          active
                            ? 'border-[#0F5B66]/35 bg-white text-[#0F5B66]'
                            : 'border-[#FCD34D] bg-[#FEF3C7] text-[#92400E]'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Bottom: Help & Support, Settings, Compact Workspace Indicator (no duplicate Profile) */}
        <div className="border-t border-[#D7E0E8]">
          <nav aria-label="Support and settings" className="space-y-0.5 px-2.5 py-2.5">
            {FOOTER_NAV.map((item) => {
              const Icon = item.icon;
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={narrow ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleSelect(item.id)}
                  className={`relative flex w-full items-center gap-2.5 rounded-md py-2 text-[13.5px] transition-colors ${
                    narrow ? 'justify-center px-2' : 'px-2.5'
                  } ${
                    active
                      ? 'bg-[#E6F2F2] font-semibold text-[#0F5B66]'
                      : 'font-medium text-[#172B3A] hover:bg-[#F5F7FA] hover:text-[#123B52]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1.5 left-0 top-1.5 w-[2.5px] rounded-r bg-[#0F5B66]"
                    />
                  )}
                  <Icon
                    strokeWidth={active ? 2 : 1.75}
                    className={`h-[17px] w-[17px] shrink-0 ${
                      active ? 'text-[#0F5B66]' : 'text-[#475569]'
                    }`}
                  />
                  {!narrow && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Compact hairline workspace footer — NOT a bulky card */}
          {!narrow && (
            <div className="border-t border-[#D7E0E8] px-5 py-3">
              <div className="truncate text-[12.5px] font-semibold text-[#123B52]">
                {DEMO_USER.zone}
              </div>
              <div className="mt-0.5 text-[11.5px] text-[#475569]">Demo workspace</div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const meta = SCREEN_META[activeScreen];

  return (
    <div className="flex min-h-screen bg-[#F5F7FA] text-[#172B3A]">
      {/* Desktop persistent sidebar (236px expanded / 64px collapsed) */}
      <aside
        className={`hidden shrink-0 border-r border-[#D7E0E8] transition-all duration-200 lg:block ${
          collapsed ? 'w-16' : 'w-[236px]'
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebar(false)}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-[248px] border-r border-[#D7E0E8] bg-white shadow-xl">
            {renderSidebar(true)}
          </div>
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="flex-1 bg-[#123B52]/35"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main content area (untouched) */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#D7E0E8] bg-white px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-md border border-[#718096] p-1.5 text-[#172B3A] hover:bg-[#F5F7FA] lg:hidden"
            >
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <div className="flex min-w-0 items-center gap-1.5 text-[14px]">
              {meta.parent && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      handleSelect(
                        activeScreen === 'results'
                          ? 'ask'
                          : activeScreen === 'source'
                          ? 'results'
                          : 'compare'
                      )
                    }
                    className="hidden font-medium text-[#174A7E] hover:underline sm:inline"
                  >
                    {meta.parent}
                  </button>
                  <span className="hidden text-[#475569] sm:inline">/</span>
                </>
              )}
              <h1 className="truncate font-semibold text-[#123B52]">{meta.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {activeScreen !== 'ask' && (
              <button
                type="button"
                onClick={() => handleSelect('ask')}
                className="hidden items-center gap-2 rounded-md border border-[#718096] bg-white px-3 py-1.5 text-[13px] font-medium text-[#172B3A] transition-colors hover:border-[#0F5B66] hover:bg-[#E6F2F2] sm:inline-flex"
              >
                <Search className="h-3.5 w-3.5 text-[#0F5B66]" strokeWidth={1.75} />
                <span>Ask Sutra</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSelect('compare')}
              aria-label={`${openIssueCount} data differences pending review`}
              title={`${openIssueCount} data differences pending review`}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#718096] bg-white text-[#172B3A] transition-colors hover:border-[#0F5B66] hover:bg-[#E6F2F2]"
            >
              <Bell className="h-4 w-4" strokeWidth={1.75} />
              {openIssueCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border border-white bg-[#92400E] px-1 text-[10px] font-semibold text-white">
                  {openIssueCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelect('profile')}
              className="flex items-center gap-2 rounded-md border border-[#718096] bg-white px-2.5 py-1 text-[13px] text-[#172B3A] transition-colors hover:border-[#123B52] hover:bg-[#F5F7FA]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#123B52] text-[11px] font-semibold text-white">
                {DEMO_USER.initials}
              </span>
              <span className="hidden font-medium md:inline">{DEMO_USER.name}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 md:px-6 md:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
