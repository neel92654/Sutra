import {
  DEMO_BRANCHES,
  DEMO_COMPARISONS,
  DEMO_DATA_SOURCES,
  DEMO_LOAN_APPLICATIONS,
} from '../data/sutraData';
import { formatINRCompact } from './format';
import type { BranchId, ComparisonRecord, LoanApplication } from '../types';

export interface QueryResult {
  query: string;
  intent: 'pending_overdue' | 'pending_all' | 'branch_comparison' | 'discrepancy' | 'summary' | 'all_loans';
  headline: string;
  summary: string;
  sourceIds: ('cbs' | 'lms' | 'mis')[];
  lastUpdated: string;
  records: LoanApplication[];
  branchChart: { label: string; value: number; subtitle?: string }[];
  relatedComparisons: ComparisonRecord[];
  recommendedAction?: {
    label: string;
    target: 'compare' | 'discrepancy' | 'reports';
    pair?: 'mis-vs-lms' | 'cbs-vs-mis';
  };
  metrics: { label: string; value: string; note?: string }[];
}

export function isPendingStatus(status: LoanApplication['status']): boolean {
  return status.startsWith('Pending');
}

function detectBranchFromQuery(q: string): Exclude<BranchId, 'all'> | null {
  if (q.includes('ahmedabad')) return 'BR-GJ-01';
  if (q.includes('vadodara')) return 'BR-GJ-02';
  if (q.includes('surat')) return 'BR-GJ-03';
  if (q.includes('rajkot')) return 'BR-GJ-04';
  if (q.includes('gandhinagar')) return 'BR-GJ-05';
  if (q.includes('anand')) return 'BR-GJ-06';
  return null;
}

export function runLocalQuery(rawQuery: string, branchFilter: BranchId = 'all'): QueryResult {
  const query =
    rawQuery.trim() || 'Show me all loan applications pending for more than seven days in Vadodara.';
  const q = query.toLowerCase();

  const mentionedBranch = detectBranchFromQuery(q);
  const effectiveBranch: BranchId = branchFilter !== 'all' ? branchFilter : mentionedBranch ?? 'all';

  const scopedLoans =
    effectiveBranch === 'all'
      ? DEMO_LOAN_APPLICATIONS
      : DEMO_LOAN_APPLICATIONS.filter((l) => l.branchId === effectiveBranch);

  const lmsSource = DEMO_DATA_SOURCES.find((s) => s.id === 'lms')!;
  const cbsSource = DEMO_DATA_SOURCES.find((s) => s.id === 'cbs')!;
  const misSource = DEMO_DATA_SOURCES.find((s) => s.id === 'mis')!;

  const buildBranchPendingChart = (list: LoanApplication[]) =>
    DEMO_BRANCHES.map((b) => ({
      label: b.name.replace(' Branch', ''),
      value: list.filter((l) => l.branchId === b.id).length,
      subtitle: b.cityArea.split(',')[0],
    }));

  // Intent 1: Discrepancy / mismatch
  if (
    q.includes('different') ||
    q.includes('mismatch') ||
    q.includes('discrepancy') ||
    (q.includes('compare') && q.includes('report'))
  ) {
    const pair: 'mis-vs-lms' | 'cbs-vs-mis' =
      q.includes('outstanding') || q.includes('amount') ? 'cbs-vs-mis' : 'mis-vs-lms';
    const comps = DEMO_COMPARISONS.filter((c) => c.datasetPair === pair);
    const diffs = comps.filter((c) => c.status !== 'match');
    const pendingAll = scopedLoans.filter((l) => isPendingStatus(l.status));

    return {
      query,
      intent: 'discrepancy',
      headline:
        pair === 'cbs-vs-mis'
          ? 'Vadodara Central Branch shows a ₹3,50,000 variance between Core Banking and MIS.'
          : `${diffs.length} record differences found between MIS Snapshot and Loan Management System.`,
      summary:
        pair === 'cbs-vs-mis'
          ? `Core Banking (${cbsSource.lastSync}) and MIS Branch Summary (${misSource.lastSync}) match for Ahmedabad Main and Surat Commercial, but differ by ₹3,50,000 for Vadodara Central Branch. Neither value is marked authoritative automatically.`
          : `MIS (${misSource.lastSync}) was captured 3h 15m before LMS (${lmsSource.lastSync}). Two records moved to Sanctioned after the morning snapshot, and one record (LN-2026-198) is absent from the active LMS queue.`,
      sourceIds: pair === 'cbs-vs-mis' ? ['cbs', 'mis'] : ['mis', 'lms'],
      lastUpdated: lmsSource.lastSync,
      records: pendingAll.slice(0, 8),
      branchChart: buildBranchPendingChart(pendingAll),
      relatedComparisons: comps,
      recommendedAction: {
        label: 'Open Compare Data',
        target: 'compare',
        pair,
      },
      metrics: [
        {
          label: 'Records Checked',
          value: String(comps.length),
          note: pair === 'cbs-vs-mis' ? 'CBS vs MIS' : 'MIS vs LMS',
        },
        { label: 'Matching', value: String(comps.filter((c) => c.status === 'match').length) },
        { label: 'Different / Missing', value: String(diffs.length), note: 'Needs review' },
        { label: 'Latest Sync', value: '09:15 AM', note: '26 Dec 2026 IST' },
      ],
    };
  }

  // Intent 2: Pending > 7 days (or overdue)
  if (
    q.includes('more than seven') ||
    q.includes('more than 7') ||
    q.includes('> 7') ||
    q.includes('overdue') ||
    q.includes('seven days')
  ) {
    const overdue = scopedLoans
      .filter((l) => isPendingStatus(l.status) && l.pendingDays > 7)
      .sort((a, b) => b.pendingDays - a.pendingDays);
    const totalValue = overdue.reduce((acc, r) => acc + r.requestedAmount, 0);
    const topBranch = DEMO_BRANCHES.map((b) => ({
      name: b.name,
      count: overdue.filter((r) => r.branchId === b.id).length,
    })).sort((a, b) => b.count - a.count)[0];

    const scopeLabel =
      effectiveBranch === 'all'
        ? 'across Gujarat demo branches'
        : `at ${DEMO_BRANCHES.find((b) => b.id === effectiveBranch)?.name ?? 'selected branch'}`;

    return {
      query,
      intent: 'pending_overdue',
      headline: `${overdue.length} loan applications have been pending for more than 7 days ${scopeLabel}.`,
      summary: `Total requested value is ${formatINRCompact(totalValue)}. ${topBranch.name} has the highest count (${topBranch.count} applications). Longest pending duration is ${overdue[0]?.pendingDays ?? 0} days (${overdue[0]?.id ?? '—'}).`,
      sourceIds: ['lms'],
      lastUpdated: lmsSource.lastSync,
      records: overdue,
      branchChart: buildBranchPendingChart(
        DEMO_LOAN_APPLICATIONS.filter((l) => isPendingStatus(l.status) && l.pendingDays > 7)
      ),
      relatedComparisons: DEMO_COMPARISONS.filter(
        (c) => c.datasetPair === 'mis-vs-lms' && c.status !== 'match'
      ),
      recommendedAction: {
        label: 'Compare with MIS Snapshot',
        target: 'compare',
        pair: 'mis-vs-lms',
      },
      metrics: [
        { label: 'Pending > 7 Days', value: String(overdue.length), note: 'Active queue' },
        { label: 'Total Requested', value: formatINRCompact(totalValue) },
        { label: 'Longest Pending', value: `${overdue[0]?.pendingDays ?? 0} days`, note: overdue[0]?.id },
        {
          label: 'Highest Branch',
          value: topBranch.name.replace(' Branch', ''),
          note: `${topBranch.count} items`,
        },
      ],
    };
  }

  // Intent 3: Branch comparison / highest pending / summary
  if (
    q.includes('branch') &&
    (q.includes('highest') ||
      q.includes('compare') ||
      q.includes('performance') ||
      q.includes('summary') ||
      q.includes('summarise'))
  ) {
    const pendingAll = scopedLoans.filter((l) => isPendingStatus(l.status));
    const totalDisbursed = DEMO_BRANCHES.reduce((acc, b) => acc + b.disbursedThisMonth, 0);
    const totalOutstanding = DEMO_BRANCHES.reduce((acc, b) => acc + b.outstandingAmount, 0);
    const isSummary =
      q.includes('summarise') || q.includes('summary') || q.includes('performance');

    const chart = DEMO_BRANCHES.map((b) => ({
      label: b.name.replace(' Branch', ''),
      value: isSummary
        ? Math.round((b.disbursedThisMonth / b.monthlyTarget) * 100)
        : pendingAll.filter((l) => l.branchId === b.id).length,
      subtitle: isSummary
        ? `${formatINRCompact(b.disbursedThisMonth)} disbursed`
        : 'pending apps',
    }));

    return {
      query,
      intent: isSummary ? 'summary' : 'branch_comparison',
      headline: isSummary
        ? `Gujarat regional disbursements stand at ${formatINRCompact(totalDisbursed)} across 6 branches this month.`
        : `Vadodara Central, Ahmedabad Main, and Surat Commercial hold the largest pending queues.`,
      summary: isSummary
        ? `Total outstanding portfolio is ${formatINRCompact(totalOutstanding)}. Surat Commercial Branch has exceeded its monthly target (104%), while ${pendingAll.length} applications remain pending across the region.`
        : `Across all active Gujarat demo branches, ${pendingAll.length} applications are currently pending verification, documents, or approval. Select any row below to inspect its status and source record.`,
      sourceIds: isSummary ? ['cbs', 'lms'] : ['lms'],
      lastUpdated: lmsSource.lastSync,
      records: pendingAll.length > 0 ? pendingAll : scopedLoans,
      branchChart: chart,
      relatedComparisons: DEMO_COMPARISONS.filter((c) => c.status !== 'match').slice(0, 2),
      recommendedAction: {
        label: 'Open Reports & Insights',
        target: 'reports',
      },
      metrics: isSummary
        ? [
            { label: 'Total Outstanding', value: formatINRCompact(totalOutstanding), note: 'CBS (Demo)' },
            { label: 'Disbursed (Dec)', value: formatINRCompact(totalDisbursed) },
            { label: 'Pending Queue', value: String(pendingAll.length), note: 'LMS (Demo)' },
            { label: 'Top Performer', value: 'Surat Comm.', note: '104% of target' },
          ]
        : [
            { label: 'Total Pending', value: String(pendingAll.length), note: '6 demo branches' },
            {
              label: 'Vadodara Central',
              value: String(pendingAll.filter((l) => l.branchId === 'BR-GJ-02').length),
            },
            {
              label: 'Ahmedabad Main',
              value: String(pendingAll.filter((l) => l.branchId === 'BR-GJ-01').length),
            },
            {
              label: 'Surat Commercial',
              value: String(pendingAll.filter((l) => l.branchId === 'BR-GJ-03').length),
            },
          ],
    };
  }

  // Intent 4: Pending applications (general)
  if (q.includes('pending')) {
    const pendingAll = scopedLoans
      .filter((l) => isPendingStatus(l.status))
      .sort((a, b) => b.pendingDays - a.pendingDays);
    const totalValue = pendingAll.reduce((acc, r) => acc + r.requestedAmount, 0);
    const overdueCount = pendingAll.filter((r) => r.pendingDays > 7).length;

    return {
      query,
      intent: 'pending_all',
      headline: `${pendingAll.length} loan applications are currently pending.`,
      summary: `${overdueCount} of these have been pending for more than 7 days. Combined requested value is ${formatINRCompact(totalValue)}.`,
      sourceIds: ['lms'],
      lastUpdated: lmsSource.lastSync,
      records: pendingAll,
      branchChart: buildBranchPendingChart(pendingAll),
      relatedComparisons: DEMO_COMPARISONS.filter(
        (c) => c.datasetPair === 'mis-vs-lms' && c.status !== 'match'
      ),
      recommendedAction: {
        label: 'Compare MIS vs LMS',
        target: 'compare',
        pair: 'mis-vs-lms',
      },
      metrics: [
        { label: 'Pending Total', value: String(pendingAll.length), note: 'LMS (Demo)' },
        { label: 'Pending > 7 Days', value: String(overdueCount), note: 'Needs follow-up' },
        { label: 'Requested Value', value: formatINRCompact(totalValue) },
        { label: 'Data Freshness', value: '09:15 AM', note: '26 Dec 2026 IST' },
      ],
    };
  }

  // Fallback keyword search
  const matched = scopedLoans.filter((l) => {
    const hay = `${l.id} ${l.branchName} ${l.loanType} ${l.status} ${l.notes}`.toLowerCase();
    return q.split(/\s+/).some((tok) => tok.length > 2 && hay.includes(tok));
  });
  const records = matched.length > 0 ? matched : scopedLoans;
  const totalValue = records.reduce((acc, r) => acc + r.requestedAmount, 0);

  return {
    query,
    intent: 'all_loans',
    headline:
      matched.length > 0
        ? `Found ${matched.length} matching loan records for "${query}".`
        : `Showing all ${records.length} demo loan records in your selected scope.`,
    summary:
      matched.length > 0
        ? `Combined requested amount for matching records is ${formatINRCompact(totalValue)}. Use filters below to narrow by branch, type, or status.`
        : `No exact keyword filter matched — displaying the full simulated Gujarat loan queue (${formatINRCompact(totalValue)}) so you can filter directly.`,
    sourceIds: ['lms', 'cbs'],
    lastUpdated: lmsSource.lastSync,
    records,
    branchChart: buildBranchPendingChart(records),
    relatedComparisons: [],
    metrics: [
      { label: 'Records Shown', value: String(records.length), note: 'Demo dataset' },
      { label: 'Total Requested', value: formatINRCompact(totalValue) },
      { label: 'Pending Items', value: String(records.filter((r) => isPendingStatus(r.status)).length) },
      {
        label: 'Disbursed / Sanctioned',
        value: String(records.filter((r) => !isPendingStatus(r.status)).length),
      },
    ],
  };
}
