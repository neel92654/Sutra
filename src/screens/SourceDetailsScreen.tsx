import { ArrowLeft, CheckCircle2, Database, Download, GitCompareArrows, ShieldCheck } from 'lucide-react';
import {
  Button,
  DemoNoticeBanner,
  Panel,
  PanelHeader,
  SourcePill,
  StatusBadge,
} from '../components/ui';
import {
  DEMO_COMPARISONS,
  DEMO_DATA_SOURCES,
  DEMO_LOAN_APPLICATIONS,
} from '../data/sutraData';
import { exportToCsv, formatINR, formatShortDate } from '../lib/format';
import type { NavigateOptions, ScreenId } from '../types';

export function SourceDetailsScreen({
  recordId,
  onNavigate,
  onNotify,
}: {
  recordId?: string;
  onNavigate: (screen: ScreenId, opts?: NavigateOptions) => void;
  onNotify: (msg: string) => void;
}) {
  const record =
    DEMO_LOAN_APPLICATIONS.find((l) => l.id === recordId) ??
    DEMO_LOAN_APPLICATIONS[0];
  const source =
    DEMO_DATA_SOURCES.find((s) => s.id === record.sourceId) ??
    DEMO_DATA_SOURCES.find((s) => s.id === 'lms')!;

  const comparison = DEMO_COMPARISONS.find((c) => c.recordId === record.id);
  const relatedRecords = DEMO_LOAN_APPLICATIONS.filter(
    (l) => l.branchId === record.branchId && l.id !== record.id
  ).slice(0, 3);

  const handleExportRecord = () => {
    exportToCsv(
      `sutra-source-${record.id}.csv`,
      [
        'Record ID',
        'Applicant Ref',
        'Branch',
        'Loan Type',
        'Requested Amount (INR)',
        'Application Date',
        'Status',
        'Pending Days',
        'Last Updated',
        'Source System',
        'Notes',
      ],
      [
        [
          record.id,
          record.applicantRef,
          record.branchName,
          record.loanType,
          record.requestedAmount,
          record.applicationDate,
          record.status,
          record.pendingDays,
          record.lastUpdated,
          source.name,
          record.notes,
        ],
      ]
    );
    onNotify(`Exported source record ${record.id} to CSV.`);
  };

  return (
    <div className="space-y-5">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => onNavigate('results')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Query Results</span>
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[#172B3A]">
                Source Record: {record.id}
              </h2>
              <StatusBadge
                tone={
                  record.status === 'Disbursed' || record.status === 'Sanctioned'
                    ? 'success'
                    : record.status === 'Pending Documents'
                    ? 'warning'
                    : 'neutral'
                }
              >
                {record.status}
              </StatusBadge>
              <StatusBadge withIcon tone="info">Simulated Demo Record</StatusBadge>
            </div>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              {record.branchName} · {record.loanType}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate('compare', { comparisonPair: 'mis-vs-lms' })}
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            <span>Compare with MIS</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportRecord}>
            <Download className="h-3.5 w-3.5" />
            <span>Export record</span>
          </Button>
        </div>
      </div>

      {/* Source Provenance Strip */}
      <Panel>
        <div className="grid grid-cols-2 divide-x divide-y divide-[#D7E0E8] sm:grid-cols-3 lg:grid-cols-5 lg:divide-y-0">
          <div className="px-4 py-3">
            <div className="text-[12px] text-[#526071]">Source system</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#172B3A]">{source.shortName}</div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[12px] text-[#526071]">Record identifier</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#172B3A]">
              {record.id} / {record.applicantRef}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[12px] text-[#526071]">Last synchronised</div>
            <div className="mt-0.5 text-[13px] font-medium text-[#172B3A]">{record.lastUpdated}</div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[12px] text-[#526071]">Access mode</div>
            <div className="mt-0.5 text-[13px] font-medium text-[#172B3A]">Read-only snapshot</div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[12px] text-[#526071]">Data freshness</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[13px] font-medium text-[#172B3A]">
              <span
                className={`h-2 w-2 rounded-full ${
                  source.status === 'connected' ? 'bg-[#166534]' : 'bg-[#92400E]'
                }`}
              />
              <span>{source.freshness}</span>
            </div>
          </div>
        </div>
      </Panel>

      {/* Main 2:1 layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Structured Record Details */}
          <Panel>
            <PanelHeader
              title="Structured record details"
              subtitle="Read-only attributes retrieved directly from the originating demo system"
              action={<SourcePill name={source.shortName} updated={record.lastUpdated} />}
            />
            <dl className="divide-y divide-[#D7E0E8] text-[13px]">
              <div className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-3">
                <dt className="text-[#475569]">Branch</dt>
                <dd className="font-medium text-[#172B3A] sm:col-span-2">
                  {record.branchName} ({record.branchId})
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-3">
                <dt className="text-[#475569]">Loan type</dt>
                <dd className="font-medium text-[#172B3A] sm:col-span-2">{record.loanType}</dd>
              </div>
              <div className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-3">
                <dt className="text-[#475569]">Requested amount</dt>
                <dd className="tabular-nums font-semibold text-[#172B3A] sm:col-span-2">
                  {formatINR(record.requestedAmount)}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-3">
                <dt className="text-[#475569]">Outstanding amount</dt>
                <dd className="tabular-nums font-medium text-[#172B3A] sm:col-span-2">
                  {formatINR(record.outstandingAmount)}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-3">
                <dt className="text-[#475569]">Application date</dt>
                <dd className="font-medium text-[#172B3A] sm:col-span-2">
                  {formatShortDate(record.applicationDate)}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-3">
                <dt className="text-[#475569]">Pending duration</dt>
                <dd className="sm:col-span-2">
                  {record.pendingDays > 0 ? (
                    <span
                      className={`tabular-nums font-semibold ${
                        record.pendingDays > 7 ? 'text-[#92400E]' : 'text-[#172B3A]'
                      }`}
                    >
                      {record.pendingDays} days
                    </span>
                  ) : (
                    <span className="text-[#475569]">Closed / not pending</span>
                  )}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-3">
                <dt className="text-[#475569]">Operational note</dt>
                <dd className="text-[#172B3A] sm:col-span-2">{record.notes}</dd>
              </div>
            </dl>
          </Panel>

          {/* Origin & Data Lineage */}
          <Panel>
            <PanelHeader
              title="Origin & data lineage"
              subtitle="How this record arrived in your Sutra workspace"
            />
            <div className="space-y-4 p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[12px] font-semibold text-[#172B3A]">
                  1
                </span>
                <div className="text-[13px]">
                  <div className="font-semibold text-[#172B3A]">
                    Recorded at branch intake ({record.branchName})
                  </div>
                  <div className="mt-0.5 text-[#475569]">
                    Submitted on {formatShortDate(record.applicationDate)} · Ref {record.applicantRef}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E6F2F3] text-[12px] font-semibold text-[#0F5B66]">
                  2
                </span>
                <div className="text-[13px]">
                  <div className="font-semibold text-[#172B3A]">
                    Synchronised in {source.shortName}
                  </div>
                  <div className="mt-0.5 text-[#475569]">
                    Latest simulated snapshot: {record.lastUpdated}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[12px] font-semibold text-[#166534]">
                  3
                </span>
                <div className="text-[13px]">
                  <div className="font-semibold text-[#172B3A]">
                    Referenced in Sutra (read-only)
                  </div>
                  <div className="mt-0.5 text-[#475569]">
                    Displayed directly without modifying any underlying source record.
                  </div>
                </div>
              </div>
            </div>
          </Panel>
        </div>

        {/* Right column: Cross-source check & related records */}
        <div className="space-y-5">
          <Panel>
            <PanelHeader
              title="Cross-source check"
              subtitle="Status in comparison snapshots"
            />
            <div className="p-4 text-[13px]">
              {comparison ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#172B3A]">{comparison.sourceAName}</span>
                    <StatusBadge
                      tone={
                        comparison.status === 'match'
                          ? 'success'
                          : comparison.status === 'missing'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {comparison.status === 'match'
                        ? 'Matched'
                        : comparison.status === 'missing'
                        ? 'Missing'
                        : 'Different'}
                    </StatusBadge>
                  </div>
                  <p className="text-[#475569]">{comparison.confirmedFinding}</p>
                  {comparison.status !== 'match' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-2 w-full"
                      onClick={() =>
                        onNavigate('discrepancy', { discrepancyId: comparison.id })
                      }
                    >
                      Investigate discrepancy
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex items-start gap-2 text-[#475569]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                  <span>
                    No discrepancy is flagged for <strong>{record.id}</strong> in the current
                    simulated comparison snapshots.
                  </span>
                </div>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Related branch records"
              subtitle={`Other applications at ${record.branchName.replace(' Branch', '')}`}
            />
            <div className="divide-y divide-[#D7E0E8]">
              {relatedRecords.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onNavigate('source', { recordId: rel.id })}
                  className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-[13px] transition-colors hover:bg-[#F5F7FA]"
                >
                  <div>
                    <div className="font-semibold text-[#172B3A]">{rel.id}</div>
                    <div className="mt-0.5 text-[12px] text-[#475569]">
                      {rel.loanType} · {formatINR(rel.requestedAmount)}
                    </div>
                  </div>
                  <span className="text-[12px] font-medium text-[#0F5B66]">Open →</span>
                </button>
              ))}
            </div>
          </Panel>

          <div className="flex items-start gap-2 rounded-lg border border-[#D7E0E8] bg-[#F5F7FA] p-3 text-[12px] text-[#475569]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#475569]" />
            <span>
              <Database className="mr-1 inline h-3 w-3 text-[#526071]" />
              Sutra preserves original source values and never modifies records in underlying banking
              systems.
            </span>
          </div>
        </div>
      </div>

      <DemoNoticeBanner compact />
    </div>
  );
}
