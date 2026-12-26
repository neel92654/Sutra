import { useMemo, useState } from 'react';
import { ArrowRight, Download, Search } from 'lucide-react';
import {
  Button,
  DemoNoticeBanner,
  EmptyState,
  MetricCell,
  Panel,
  PanelHeader,
  SourcePill,
  StatusBadge,
} from '../components/ui';
import { DEMO_COMPARISONS } from '../data/sutraData';
import { exportToCsv } from '../lib/format';
import type { ComparisonStatus, NavigateOptions, ScreenId } from '../types';

export function CompareDataScreen({
  initialPair = 'mis-vs-lms',
  reviewedIds,
  onNavigate,
  onNotify,
}: {
  initialPair?: 'mis-vs-lms' | 'cbs-vs-mis';
  reviewedIds: Set<string>;
  onNavigate: (screen: ScreenId, opts?: NavigateOptions) => void;
  onNotify: (msg: string) => void;
}) {
  const [pair, setPair] = useState<'mis-vs-lms' | 'cbs-vs-mis'>(initialPair);
  const [statusFilter, setStatusFilter] = useState<'all' | ComparisonStatus>('all');
  const [search, setSearch] = useState('');

  const datasetRows = useMemo(
    () => DEMO_COMPARISONS.filter((c) => c.datasetPair === pair),
    [pair]
  );

  const counts = useMemo(() => {
    const match = datasetRows.filter((r) => r.status === 'match').length;
    const diff = datasetRows.filter((r) => r.status === 'diff').length;
    const missing = datasetRows.filter((r) => r.status === 'missing').length;
    return { total: datasetRows.length, match, diff, missing };
  }, [datasetRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return datasetRows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.recordId} ${r.branchName} ${r.field} ${r.sourceAValue} ${r.sourceBValue}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [datasetRows, statusFilter, search]);

  const isMisLms = pair === 'mis-vs-lms';

  const handleExport = () => {
    exportToCsv(
      `sutra-comparison-${pair}.csv`,
      ['Record ID', 'Branch', 'Field', 'Source A', 'Value A', 'Source B', 'Value B', 'Comparison Result', 'Summary'],
      filtered.map((r) => [
        r.recordId,
        r.branchName,
        r.field,
        r.sourceAName,
        r.sourceAValue,
        r.sourceBName,
        r.sourceBValue,
        r.status,
        r.differenceSummary,
      ])
    );
    onNotify(`Exported ${filtered.length} comparison rows to CSV.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-[#123B52]">
            Compare reports and sources
          </h2>
          <p className="mt-0.5 text-[13px] text-[#475569]">
            Record-level comparison showing differences clearly without assuming either source is
            automatically correct.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleExport}>
          <Download className="h-3.5 w-3.5" />
          <span>Export comparison CSV</span>
        </Button>
      </div>

      {/* Dataset Pair Selector */}
      <Panel className="p-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="compare-pair" className="text-[12px] font-medium text-[#475569]">
              Comparison dataset
            </label>
            <select
              id="compare-pair"
              value={pair}
              onChange={(e) => {
                setPair(e.target.value as 'mis-vs-lms' | 'cbs-vs-mis');
                setStatusFilter('all');
              }}
              className="mt-1 w-full rounded-md border border-[#718096] bg-white px-3 py-2 text-[13px] font-medium text-[#172B3A]"
            >
              <option value="mis-vs-lms">MIS Daily Snapshot vs Loan Management System</option>
              <option value="cbs-vs-mis">Core Banking System vs MIS Branch Summary</option>
            </select>
          </div>

          <div className="rounded-md border border-[#D7E0E8] bg-[#F5F7FA] px-3 py-2">
            <div className="text-[12px] text-[#475569]">Source A</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#172B3A]">
              {isMisLms ? 'MIS Snapshot (Demo)' : 'Core Banking System (Demo)'}
            </div>
            <div className="mt-0.5 text-[12px] text-[#475569]">
              {isMisLms ? 'Updated 23 Dec 2026, 06:00 AM' : 'Updated 23 Dec 2026, 09:00 AM'}
            </div>
          </div>

          <div className="rounded-md border border-[#D7E0E8] bg-[#F5F7FA] px-3 py-2">
            <div className="text-[12px] text-[#475569]">Source B</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#172B3A]">
              {isMisLms ? 'Loan Management System (Demo)' : 'MIS Branch Summary (Demo)'}
            </div>
            <div className="mt-0.5 text-[12px] text-[#475569]">
              {isMisLms ? 'Updated 23 Dec 2026, 09:15 AM' : 'Updated 23 Dec 2026, 06:00 AM'}
            </div>
          </div>
        </div>
      </Panel>

      {/* Summary Strip */}
      <Panel>
        <div className="grid grid-cols-2 divide-x divide-y divide-[#D7E0E8] sm:divide-y-0 lg:grid-cols-4">
          <MetricCell
            label="Records Compared"
            value={String(counts.total)}
            note="December 2026 snapshot"
          />
          <MetricCell
            label="Matching"
            value={String(counts.match)}
            note="Values agree"
            onClick={() => setStatusFilter('match')}
          />
          <MetricCell
            label="Different Values"
            value={String(counts.diff)}
            note="Requires verification"
            onClick={() => setStatusFilter('diff')}
          />
          <MetricCell
            label="Missing Records"
            value={String(counts.missing)}
            note="Present in one source only"
            onClick={() => setStatusFilter('missing')}
          />
        </div>
      </Panel>

      {/* Record-level diff table */}
      <Panel>
        <PanelHeader
          title="Record-level comparison"
          subtitle="Select any differing or missing record to inspect evidence and timestamps"
          action={
            <SourcePill
              name="Neutral comparison"
              updated="No source auto-selected"
            />
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D7E0E8] bg-[#F5F7FA] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `All (${counts.total})`],
                ['diff', `Different (${counts.diff})`],
                ['missing', `Missing (${counts.missing})`],
                ['match', `Matching (${counts.match})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors ${
                  statusFilter === key
                    ? 'bg-[#0F5B66] text-white'
                    : 'bg-white text-[#475569] ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#526071]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search record or branch..."
              className="w-full rounded-md border border-[#D7E0E8] bg-white py-1.5 pl-8 pr-2.5 text-[13px] text-[#172B3A] placeholder:text-[#526071]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No records match this filter"
              description="Try switching back to All records or clearing the search box."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setStatusFilter('all');
                    setSearch('');
                  }}
                >
                  Show all records
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#D7E0E8] bg-[#F5F7FA] text-[12px] font-medium text-[#475569]">
                  <th className="px-4 py-2.5">Record ID</th>
                  <th className="px-3.5 py-2.5">Branch</th>
                  <th className="px-3.5 py-2.5">Field</th>
                  <th className="px-3.5 py-2.5">Source A</th>
                  <th className="px-3.5 py-2.5">Source B</th>
                  <th className="px-3.5 py-2.5">Result</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D7E0E8]">
                {filtered.map((row) => {
                  const isReviewed = reviewedIds.has(row.id);
                  return (
                    <tr
                      key={row.id}
                      className={
                        row.status === 'diff'
                          ? 'bg-[#FEF3C7]/45 transition-colors hover:bg-[#FEF3C7]'
                          : row.status === 'missing'
                          ? 'bg-[#FEE2E2]/45 transition-colors hover:bg-rose-50/60'
                          : 'transition-colors hover:bg-[#F5F7FA]'
                      }
                    >
                      <td className="px-4 py-3 font-medium text-[#172B3A]">{row.recordId}</td>
                      <td className="px-3.5 py-3 text-[#475569]">
                        {row.branchName.replace(' Branch', '')}
                      </td>
                      <td className="px-3.5 py-3 text-[#475569]">{row.field}</td>
                      <td className="tabular-nums px-3.5 py-3 font-medium text-[#172B3A]">
                        {row.sourceAValue}
                      </td>
                      <td className="tabular-nums px-3.5 py-3 font-medium text-[#172B3A]">
                        {row.sourceBValue}
                      </td>
                      <td className="px-3.5 py-3">
                        {isReviewed ? (
                          <StatusBadge withIcon tone="success">Reviewed</StatusBadge>
                        ) : row.status === 'match' ? (
                          <StatusBadge withIcon tone="success">Match</StatusBadge>
                        ) : row.status === 'missing' ? (
                          <StatusBadge withIcon tone="danger">Missing</StatusBadge>
                        ) : (
                          <StatusBadge withIcon tone="warning">Different</StatusBadge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.status === 'match' ? (
                          <span className="text-[12px] text-[#526071]">No action</span>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => onNavigate('discrepancy', { discrepancyId: row.id })}
                          >
                            <span>Inspect</span>
                            <ArrowRight className="h-3 w-3" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <DemoNoticeBanner compact />
    </div>
  );
}
