import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Download,
  GitCompareArrows,
  Search,
} from 'lucide-react';
import {
  Button,
  EmptyState,
  MetricCell,
  Panel,
  PanelHeader,
  QueryInput,
  SimpleBarChart,
  SourcePill,
  StatusBadge,
} from '../components/ui';
import { DEMO_BRANCHES, DEMO_DATA_SOURCES } from '../data/sutraData';
import { exportToCsv, formatINR, formatINRCompact, formatShortDate } from '../lib/format';
import { runLocalQuery } from '../lib/queryEngine';
import type { BranchId, LoanApplication, NavigateOptions, ScreenId } from '../types';

type SortKey = 'id' | 'pendingDays' | 'requestedAmount' | 'applicationDate';

export function QueryResultsScreen({
  query,
  branchFilter,
  compactTables,
  showIndianCompact,
  onRunQuery,
  onNavigate,
  onNotify,
}: {
  query: string;
  branchFilter: BranchId;
  compactTables: boolean;
  showIndianCompact: boolean;
  onRunQuery: (query: string, branch?: BranchId) => void;
  onNavigate: (screen: ScreenId, opts?: NavigateOptions) => void;
  onNotify: (msg: string) => void;
}) {
  const [draftQuery, setDraftQuery] = useState(query);
  const [selectedBranch, setSelectedBranch] = useState<BranchId>(branchFilter);
  const [loanTypeFilter, setLoanTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tableSearch, setTableSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('pendingDays');
  const [sortAsc, setSortAsc] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const result = useMemo(
    () => runLocalQuery(query, selectedBranch),
    [query, selectedBranch]
  );

  const loanTypes = useMemo(
    () => Array.from(new Set(result.records.map((r) => r.loanType))),
    [result.records]
  );
  const statuses = useMemo(
    () => Array.from(new Set(result.records.map((r) => r.status))),
    [result.records]
  );

  const filteredRecords = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const list = result.records.filter((r) => {
      if (loanTypeFilter !== 'all' && r.loanType !== loanTypeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.id} ${r.branchName} ${r.loanType} ${r.status} ${r.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'pendingDays') cmp = a.pendingDays - b.pendingDays;
      else if (sortKey === 'requestedAmount') cmp = a.requestedAmount - b.requestedAmount;
      else if (sortKey === 'applicationDate') cmp = a.applicationDate.localeCompare(b.applicationDate);
      else cmp = a.id.localeCompare(b.id);
      return sortAsc ? cmp : -cmp;
    });
  }, [result.records, loanTypeFilter, statusFilter, tableSearch, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((prev) => !prev);
    else {
      setSortKey(key);
      setSortAsc(key === 'id');
    }
  };

  const handleExport = () => {
    exportToCsv(
      'sutra-query-results.csv',
      ['Application ID', 'Branch', 'Loan Type', 'Requested Amount (INR)', 'Application Date', 'Status', 'Pending Days', 'Last Updated', 'Source'],
      filteredRecords.map((r) => [
        r.id,
        r.branchName,
        r.loanType,
        r.requestedAmount,
        r.applicationDate,
        r.status,
        r.pendingDays,
        r.lastUpdated,
        'Loan Management System (Demo)',
      ])
    );
    onNotify(`Exported ${filteredRecords.length} records to CSV.`);
  };

  const statusTone = (status: LoanApplication['status']) => {
    if (status === 'Disbursed' || status === 'Sanctioned') return 'success';
    if (status === 'Pending Documents') return 'warning';
    if (status === 'Pending Approval') return 'info';
    return 'neutral';
  };

  const cellPad = compactTables ? 'px-3 py-1.5' : 'px-3.5 py-2.5';

  return (
    <div className="space-y-5">
      {/* Top refine bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => onNavigate('ask')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Back</span>
          </Button>
          <div className="flex-1">
            <QueryInput
              value={draftQuery}
              onChange={setDraftQuery}
              onSubmit={() => onRunQuery(draftQuery, selectedBranch)}
              placeholder="Refine your question..."
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {result.recommendedAction && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (result.recommendedAction?.target === 'compare') {
                  onNavigate('compare', { comparisonPair: result.recommendedAction.pair });
                } else if (result.recommendedAction?.target === 'reports') {
                  onNavigate('reports');
                }
              }}
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>{result.recommendedAction.label}</span>
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={handleExport} disabled={filteredRecords.length === 0}>
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Primary Answer Banner — clear finding first */}
      <Panel className="overflow-hidden">
        <div className="border-b border-[#D7E0E8] px-5 py-4">
          <div className="text-[12px] font-medium uppercase tracking-wider text-[#526071]">
            Answer Summary
          </div>
          <h2 className="mt-1 text-base font-semibold tracking-tight text-[#172B3A]">
            {result.headline}
          </h2>
          <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-[#475569]">
            {result.summary}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-[#526071]">Sources:</span>
            {result.sourceIds.map((id) => {
              const src = DEMO_DATA_SOURCES.find((s) => s.id === id);
              if (!src) return null;
              return (
                <SourcePill
                  key={src.id}
                  name={src.shortName}
                  updated={src.lastSync}
                  onClick={() => onNavigate('sources')}
                />
              );
            })}
          </div>
        </div>

        {/* Summary metrics */}
        <div className="grid grid-cols-2 divide-x divide-y divide-[#D7E0E8] sm:divide-y-0 lg:grid-cols-4">
          {result.metrics.map((m) => (
            <MetricCell key={m.label} label={m.label} value={m.value} note={m.note} />
          ))}
        </div>
      </Panel>

      {/* Main data table + side chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelHeader
            title={`Detailed records (${filteredRecords.length})`}
            subtitle="Click any row to view notes and source reference"
          />

          {/* Filter toolbar */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#D7E0E8] bg-[#F5F7FA] px-4 py-2.5">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#526071]" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Search ID, branch, notes..."
                className="w-full rounded-md border border-[#D7E0E8] bg-white py-1.5 pl-8 pr-2.5 text-[13px] text-[#172B3A] placeholder:text-[#526071]"
              />
            </div>
            <select
              aria-label="Filter by branch"
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value as BranchId)}
              className="rounded-md border border-[#D7E0E8] bg-white px-2.5 py-1.5 text-[13px] text-[#172B3A]"
            >
              <option value="all">All branches</option>
              {DEMO_BRANCHES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by loan type"
              value={loanTypeFilter}
              onChange={(e) => setLoanTypeFilter(e.target.value)}
              className="rounded-md border border-[#D7E0E8] bg-white px-2.5 py-1.5 text-[13px] text-[#172B3A]"
            >
              <option value="all">All loan types</option>
              {loanTypes.map((lt) => (
                <option key={lt} value={lt}>
                  {lt}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-[#D7E0E8] bg-white px-2.5 py-1.5 text-[13px] text-[#172B3A]"
            >
              <option value="all">All statuses</option>
              {statuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No matching records"
                description="Try clearing your search text or selecting 'All' in the filters above."
                action={
                  <Button
                    size="sm"
                    onClick={() => {
                      setTableSearch('');
                      setLoanTypeFilter('all');
                      setStatusFilter('all');
                      setSelectedBranch('all');
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#D7E0E8] bg-[#F5F7FA] text-[12px] font-medium text-[#475569]">
                    <th className="w-8 px-2 py-2" />
                    <th className="px-3.5 py-2">
                      <button
                        type="button"
                        onClick={() => toggleSort('id')}
                        className="inline-flex items-center gap-1 hover:text-[#172B3A]"
                      >
                        Application ID
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3.5 py-2">Branch</th>
                    <th className="px-3.5 py-2">Loan Type</th>
                    <th className="px-3.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('requestedAmount')}
                        className="inline-flex items-center gap-1 hover:text-[#172B3A]"
                      >
                        Amount
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3.5 py-2">Status</th>
                    <th className="px-3.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('pendingDays')}
                        className="inline-flex items-center gap-1 hover:text-[#172B3A]"
                      >
                        Pending
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D7E0E8]">
                  {filteredRecords.map((row) => {
                    const isOpen = expandedId === row.id;
                    return (
                      <React.Fragment key={row.id}>
                        <tr
                          onClick={() => setExpandedId(isOpen ? null : row.id)}
                          className="cursor-pointer transition-colors hover:bg-[#F5F7FA]"
                        >
                          <td className="pl-3 text-[#526071]">
                            {isOpen ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </td>
                          <td className={`${cellPad} font-medium text-[#172B3A]`}>{row.id}</td>
                          <td className={`${cellPad} text-[#475569]`}>
                            {row.branchName.replace(' Branch', '')}
                          </td>
                          <td className={`${cellPad} text-[#475569]`}>{row.loanType}</td>
                          <td className={`${cellPad} tabular-nums text-right font-medium text-[#172B3A]`}>
                            {showIndianCompact
                              ? formatINRCompact(row.requestedAmount)
                              : formatINR(row.requestedAmount)}
                          </td>
                          <td className={cellPad}>
                            <StatusBadge withIcon tone={statusTone(row.status)}>{row.status}</StatusBadge>
                          </td>
                          <td className={`${cellPad} tabular-nums text-right font-medium`}>
                            {row.pendingDays > 0 ? (
                              <span
                                className={
                                  row.pendingDays > 7 ? 'text-[#92400E]' : 'text-[#475569]'
                                }
                              >
                                {row.pendingDays}d
                              </span>
                            ) : (
                              <span className="text-[#526071]">—</span>
                            )}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-[#F5F7FA]">
                            <td colSpan={7} className="px-6 py-3">
                              <div className="grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-3">
                                <div>
                                  <div className="text-[12px] font-medium text-[#526071]">
                                    Operational Note
                                  </div>
                                  <p className="mt-0.5 text-[#172B3A]">{row.notes}</p>
                                </div>
                                <div>
                                  <div className="text-[12px] font-medium text-[#526071]">
                                    Application Date & Amount
                                  </div>
                                  <p className="tabular-nums mt-0.5 text-[#172B3A]">
                                    {formatShortDate(row.applicationDate)} ·{' '}
                                    {formatINR(row.requestedAmount)}
                                  </p>
                                </div>
                                <div>
                                  <div className="text-[12px] font-medium text-[#526071]">
                                    Source & Reference
                                  </div>
                                  <p className="mt-0.5 text-[#172B3A]">
                                    {row.sourceId === 'cbs'
                                      ? 'Core Banking (Demo)'
                                      : 'LMS (Demo)'}{' '}
                                    · {row.lastUpdated}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onNavigate('source', { recordId: row.id });
                                    }}
                                    className="mt-1.5 text-[12px] font-medium text-[#0F5B66] hover:underline"
                                  >
                                    View source details →
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        {/* Breakdown Chart + Related Discrepancies */}
        <div className="space-y-5">
          <Panel>
            <PanelHeader
              title={
                result.intent === 'summary'
                  ? 'Monthly target achievement'
                  : 'Branch breakdown'
              }
              subtitle={
                result.intent === 'summary'
                  ? 'Percentage of December target'
                  : 'Count across demo branches'
              }
            />
            <div className="p-4">
              <SimpleBarChart
                data={result.branchChart}
                unit={result.intent === 'summary' ? '%' : ''}
              />
            </div>
          </Panel>

          {result.relatedComparisons.length > 0 && (
            <Panel>
              <PanelHeader
                title="Related source differences"
                subtitle="Items worth verifying"
              />
              <div className="divide-y divide-[#D7E0E8]">
                {result.relatedComparisons.map((cmp) => (
                  <div key={cmp.id} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[#172B3A]">{cmp.recordId}</span>
                      <StatusBadge withIcon tone={cmp.status === 'missing' ? 'danger' : 'warning'}>
                        {cmp.status === 'missing' ? 'Missing' : 'Differs'}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 text-[12px] text-[#475569]">{cmp.differenceSummary}</p>
                    <button
                      type="button"
                      onClick={() => onNavigate('discrepancy', { discrepancyId: cmp.id })}
                      className="mt-1.5 text-[12px] font-medium text-[#0F5B66] hover:underline"
                    >
                      Investigate record →
                    </button>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
