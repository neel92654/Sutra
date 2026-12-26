import { useState } from 'react';
import { AlertTriangle, ArrowRight, ArrowUpRight, Clock, FileText } from 'lucide-react';
import {
  Button,
  DemoNoticeBanner,
  MetricCell,
  Panel,
  PanelHeader,
  QueryInput,
  StatusBadge,
} from '../components/ui';
import {
  DEMO_BRANCHES,
  DEMO_COMPARISONS,
  DEMO_DATA_SOURCES,
  DEMO_LOAN_APPLICATIONS,
  DEMO_REPORTS,
  DEMO_USER,
  EXAMPLE_PROMPTS,
} from '../data/sutraData';
import { formatINRCompact } from '../lib/format';
import { isPendingStatus } from '../lib/queryEngine';
import type { NavigateOptions, QueryHistoryItem, ScreenId } from '../types';

export function DashboardScreen({
  queryHistory,
  reviewedIds,
  onRunQuery,
  onNavigate,
}: {
  queryHistory: QueryHistoryItem[];
  reviewedIds: Set<string>;
  onRunQuery: (query: string) => void;
  onNavigate: (screen: ScreenId, opts?: NavigateOptions) => void;
}) {
  const [question, setQuestion] = useState('');

  const pendingLoans = DEMO_LOAN_APPLICATIONS.filter((l) => isPendingStatus(l.status));
  const overdueLoans = pendingLoans.filter((l) => l.pendingDays > 7);
  const totalOutstanding = DEMO_BRANCHES.reduce((acc, b) => acc + b.outstandingAmount, 0);
  const openDiscrepancies = DEMO_COMPARISONS.filter(
    (c) => c.status !== 'match' && !reviewedIds.has(c.id)
  );
  const connectedCount = DEMO_DATA_SOURCES.length;
  const partialCount = DEMO_DATA_SOURCES.filter((s) => s.status === 'partial').length;

  const handleSubmit = (q?: string) => {
    const finalQuery = (q ?? question).trim() || EXAMPLE_PROMPTS[0];
    onRunQuery(finalQuery);
  };

  return (
    <div className="space-y-5">
      {/* Compact Header & Primary Action */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-[22px] font-semibold tracking-tight text-[#123B52]">
              {DEMO_USER.zone} Overview
            </h2>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              {DEMO_USER.department} · Last refreshed 26 Dec 2026, 09:15 AM IST
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => onNavigate('reports')}>
            <span>View reports</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Ask Sutra entry point — clean Notion-inspired workspace prompt */}
        <Panel className="p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[#172B3A]">
              Ask a question across your connected operational records
            </span>
            <span className="text-[12px] text-[#526071]">
              Read-only · Backed by source timestamps
            </span>
          </div>
          <QueryInput
            value={question}
            onChange={setQuestion}
            onSubmit={() => handleSubmit()}
            placeholder="e.g., Show me all loan applications pending for more than seven days in Vadodara."
          />
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[12px] text-[#526071]">Common questions:</span>
            {EXAMPLE_PROMPTS.slice(0, 3).map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSubmit(prompt)}
                className="rounded-md border border-[#D7E0E8] bg-[#F5F7FA] px-2.5 py-1 text-[12px] text-[#475569] transition-colors hover:border-[#718096] hover:bg-white hover:text-[#172B3A]"
              >
                {prompt}
              </button>
            ))}
          </div>
        </Panel>
      </div>

      {/* Unified KPI strip — Stripe-inspired hairline dividers */}
      <Panel>
        <div className="grid grid-cols-1 divide-y divide-[#D7E0E8] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <MetricCell
            label="Pending Applications"
            value={String(pendingLoans.length)}
            note="Loan Management System (Demo)"
            onClick={() => onRunQuery('Show me all pending loan applications.')}
          />
          <MetricCell
            label="Pending Over 7 Days"
            value={String(overdueLoans.length)}
            note="Requires branch follow-up"
            onClick={() => onRunQuery(EXAMPLE_PROMPTS[0])}
          />
          <MetricCell
            label="Total Outstanding"
            value={formatINRCompact(totalOutstanding)}
            note="Core Banking System (Demo)"
            onClick={() => onNavigate('reports')}
          />
          <MetricCell
            label="Differences to Review"
            value={String(openDiscrepancies.length)}
            note={`${connectedCount} demo sources (${partialCount} delayed)`}
            onClick={() => onNavigate('compare')}
          />
        </div>
      </Panel>

      {/* Main 2-column operational area */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Pending Data Discrepancies */}
        <Panel className="lg:col-span-2">
          <PanelHeader
            title="Data inconsistencies requiring attention"
            subtitle="Records where two systems report different values or presence"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('compare')}>
                <span>Compare reports</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            }
          />
          <div className="divide-y divide-[#D7E0E8]">
            {DEMO_COMPARISONS.filter((c) => c.status !== 'match')
              .slice(0, 3)
              .map((item) => {
                const isReviewed = reviewedIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#F5F7FA]/80"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!isReviewed && (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#92400E]" />
                        )}
                        <span className="text-[13px] font-medium text-[#172B3A]">
                          {item.recordId} — {item.field}
                        </span>
                        <StatusBadge
                          tone={
                            isReviewed
                              ? 'success'
                              : item.status === 'missing'
                              ? 'danger'
                              : 'warning'
                          }
                        >
                          {isReviewed
                            ? 'Marked for review'
                            : item.status === 'missing'
                            ? 'Missing record'
                            : 'Value difference'}
                        </StatusBadge>
                      </div>
                      <p className="mt-1 text-[13px] text-[#475569]">{item.differenceSummary}</p>
                      <div className="mt-1 text-[12px] text-[#526071]">
                        {item.branchName} · {item.sourceAName} vs {item.sourceBName}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => onNavigate('discrepancy', { discrepancyId: item.id })}
                    >
                      View details
                    </Button>
                  </div>
                );
              })}
          </div>
        </Panel>

        {/* Data Source Health */}
        <Panel>
          <PanelHeader
            title="Data sources"
            subtitle="Simulated system status"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('sources')}>
                View all
              </Button>
            }
          />
          <div className="divide-y divide-[#D7E0E8]">
            {DEMO_DATA_SOURCES.map((src) => (
              <button
                key={src.id}
                type="button"
                onClick={() => onNavigate('sources')}
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-[#F5F7FA]"
              >
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-[#172B3A]">
                    {src.shortName}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#475569]">{src.freshness}</div>
                </div>
                <StatusBadge withIcon tone={src.status === 'connected' ? 'success' : 'warning'}>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      src.status === 'connected' ? 'bg-[#166534]' : 'bg-[#92400E]'
                    }`}
                  />
                  {src.status === 'connected' ? 'Ready' : 'Delayed'}
                </StatusBadge>
              </button>
            ))}
          </div>
        </Panel>
      </div>

      {/* Recent Queries & Recently Viewed Reports */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Recent queries"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('ask')}>
                Ask Sutra
              </Button>
            }
          />
          <div className="divide-y divide-[#D7E0E8]">
            {queryHistory.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onRunQuery(item.query)}
                className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F5F7FA]"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#526071]" />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-[#172B3A]">
                      {item.query}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#475569]">
                      {item.resultCount} records · {item.sourceLabel}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 text-[12px] text-[#526071]">{item.timestamp}</span>
              </button>
            ))}
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Recently viewed reports"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('reports')}>
                All reports
              </Button>
            }
          />
          <div className="divide-y divide-[#D7E0E8]">
            {DEMO_REPORTS.map((rep) => (
              <div
                key={rep.id}
                className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#F5F7FA]"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#526071]" />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-[#172B3A]">
                      {rep.title}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#475569]">
                      {rep.period} · {rep.sourceLabel}
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onNavigate('reports')}
                >
                  Open
                </Button>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <DemoNoticeBanner compact />
    </div>
  );
}
