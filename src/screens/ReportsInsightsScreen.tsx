import { Download, GitCompareArrows } from 'lucide-react';
import {
  Button,
  DemoNoticeBanner,
  DualBarTrendChart,
  MetricCell,
  Panel,
  PanelHeader,
  SimpleBarChart,
  SourcePill,
  StatusBadge,
} from '../components/ui';
import {
  DEMO_BRANCHES,
  DEMO_LOAN_APPLICATIONS,
  DEMO_REPORTS,
  MONTHLY_OPERATIONAL_TREND,
} from '../data/sutraData';
import { exportToCsv, formatINR, formatINRCompact } from '../lib/format';
import { isPendingStatus } from '../lib/queryEngine';
import type { NavigateOptions, ScreenId } from '../types';

export function ReportsInsightsScreen({
  showIndianCompact,
  onNavigate,
  onNotify,
}: {
  showIndianCompact: boolean;
  onNavigate: (screen: ScreenId, opts?: NavigateOptions) => void;
  onNotify: (msg: string) => void;
}) {
  const totalOutstanding = DEMO_BRANCHES.reduce((a, b) => a + b.outstandingAmount, 0);
  const totalDisbursed = DEMO_BRANCHES.reduce((a, b) => a + b.disbursedThisMonth, 0);
  const totalTarget = DEMO_BRANCHES.reduce((a, b) => a + b.monthlyTarget, 0);
  const pendingCount = DEMO_LOAN_APPLICATIONS.filter((l) => isPendingStatus(l.status)).length;
  const pctTarget = Math.round((totalDisbursed / totalTarget) * 100);

  const exportBranchCsv = () => {
    exportToCsv(
      'sutra-branch-performance-dec-2026.csv',
      ['Branch ID', 'Branch Name', 'Area', 'Manager', 'Outstanding (INR)', 'Disbursed This Month (INR)', 'Monthly Target (INR)', 'Pending Applications'],
      DEMO_BRANCHES.map((b) => [
        b.id,
        b.name,
        b.cityArea,
        b.manager,
        b.outstandingAmount,
        b.disbursedThisMonth,
        b.monthlyTarget,
        DEMO_LOAN_APPLICATIONS.filter((l) => l.branchId === b.id && isPendingStatus(l.status)).length,
      ])
    );
    onNotify('Exported branch performance summary to CSV.');
  };

  const pendingChartData = DEMO_BRANCHES.map((b) => ({
    label: b.name.replace(' Branch', ''),
    value: DEMO_LOAN_APPLICATIONS.filter((l) => l.branchId === b.id && isPendingStatus(l.status)).length,
    subtitle: `${DEMO_LOAN_APPLICATIONS.filter((l) => l.branchId === b.id && isPendingStatus(l.status) && l.pendingDays > 7).length} over 7 days`,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-[#123B52]">
            Reports & operational insights
          </h2>
          <p className="mt-0.5 text-[13px] text-[#475569]">
            Summaries generated directly from simulated branch and loan datasets for December 2026.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => onNavigate('compare')}>
            <GitCompareArrows className="h-3.5 w-3.5" />
            <span>Compare reports</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={exportBranchCsv}>
            <Download className="h-3.5 w-3.5" />
            <span>Export summary</span>
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <Panel>
        <div className="grid grid-cols-2 divide-x divide-y divide-[#D7E0E8] sm:divide-y-0 lg:grid-cols-4">
          <MetricCell
            label="Total Outstanding"
            value={formatINRCompact(totalOutstanding)}
            note="Core Banking (Demo)"
          />
          <MetricCell
            label="Disbursed (Dec 2026)"
            value={formatINRCompact(totalDisbursed)}
            note={`${pctTarget}% of monthly target`}
          />
          <MetricCell
            label="Active Pending Queue"
            value={String(pendingCount)}
            note="LMS (Demo)"
          />
          <MetricCell
            label="Monthly Target"
            value={formatINRCompact(totalTarget)}
            note="6 Gujarat demo branches"
          />
        </div>
      </Panel>

      {/* Trends & Branch Pending Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Monthly processing trend"
            subtitle="Simulated operational volume (Jul – Dec 2026)"
          />
          <div className="p-4">
            <DualBarTrendChart data={MONTHLY_OPERATIONAL_TREND} />
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Pending applications by branch"
            subtitle="Current active queue from LMS (Demo)"
          />
          <div className="p-4">
            <SimpleBarChart data={pendingChartData} barColor="#0F5B66" />
          </div>
        </Panel>
      </div>

      {/* Branch Comparison Table */}
      <Panel>
        <PanelHeader
          title="Branch performance comparison"
          subtitle="Figures formatted consistently in Indian rupees"
          action={<SourcePill name="CBS + LMS (Demo)" updated="26 Dec 2026 IST" />}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#D7E0E8] bg-[#F5F7FA] text-[12px] font-medium text-[#475569]">
                <th className="px-4 py-2.5">Branch</th>
                <th className="px-3.5 py-2.5">Manager</th>
                <th className="px-3.5 py-2.5 text-right">Outstanding</th>
                <th className="px-3.5 py-2.5 text-right">Disbursed (Dec)</th>
                <th className="px-3.5 py-2.5 text-right">Target</th>
                <th className="px-3.5 py-2.5 text-right">Pending</th>
                <th className="px-4 py-2.5 text-right">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D7E0E8]">
              {DEMO_BRANCHES.map((b) => {
                const pending = DEMO_LOAN_APPLICATIONS.filter(
                  (l) => l.branchId === b.id && isPendingStatus(l.status)
                ).length;
                const progress = Math.round((b.disbursedThisMonth / b.monthlyTarget) * 100);
                return (
                  <tr key={b.id} className="transition-colors hover:bg-[#F5F7FA]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#172B3A]">{b.name}</div>
                      <div className="text-[12px] text-[#475569]">{b.cityArea}</div>
                    </td>
                    <td className="px-3.5 py-3 text-[#475569]">{b.manager}</td>
                    <td className="tabular-nums px-3.5 py-3 text-right font-medium text-[#172B3A]">
                      {showIndianCompact
                        ? formatINRCompact(b.outstandingAmount)
                        : formatINR(b.outstandingAmount)}
                    </td>
                    <td className="tabular-nums px-3.5 py-3 text-right text-[#172B3A]">
                      {showIndianCompact
                        ? formatINRCompact(b.disbursedThisMonth)
                        : formatINR(b.disbursedThisMonth)}
                    </td>
                    <td className="tabular-nums px-3.5 py-3 text-right text-[#475569]">
                      {showIndianCompact
                        ? formatINRCompact(b.monthlyTarget)
                        : formatINR(b.monthlyTarget)}
                    </td>
                    <td className="tabular-nums px-3.5 py-3 text-right font-medium text-[#172B3A]">
                      {pending}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <StatusBadge withIcon tone={progress >= 100 ? 'success' : progress >= 85 ? 'info' : 'warning'}>
                        {progress}%
                      </StatusBadge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Saved Reports */}
      <Panel>
        <PanelHeader title="Saved reports" subtitle="Quick access to recurring operational snapshots" />
        <div className="divide-y divide-[#D7E0E8]">
          {DEMO_REPORTS.map((rep) => (
            <div
              key={rep.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-[#172B3A]">{rep.title}</span>
                  <StatusBadge withIcon tone="neutral">{rep.category}</StatusBadge>
                </div>
                <p className="mt-0.5 text-[13px] text-[#475569]">{rep.description}</p>
                <div className="mt-1 text-[12px] text-[#526071]">
                  {rep.period} · {rep.sourceLabel} · Updated {rep.updatedAt}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {rep.defaultComparison && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onNavigate('compare', { comparisonPair: rep.defaultComparison })
                    }
                  >
                    Compare
                  </Button>
                )}
                <Button size="sm" variant="secondary" onClick={exportBranchCsv}>
                  <Download className="h-3.5 w-3.5" />
                  <span>CSV</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <DemoNoticeBanner compact />
    </div>
  );
}
