import { AlertCircle, ArrowLeft, CheckCircle2, HelpCircle, Info } from 'lucide-react';
import {
  Button,
  DemoNoticeBanner,
  Panel,
  PanelHeader,
  SourcePill,
  StatusBadge,
} from '../components/ui';
import { DEMO_COMPARISONS } from '../data/sutraData';
import type { NavigateOptions, ScreenId } from '../types';

export function DiscrepancyDetailsScreen({
  discrepancyId,
  reviewedIds,
  onToggleReviewed,
  onNavigate,
}: {
  discrepancyId?: string;
  reviewedIds: Set<string>;
  onToggleReviewed: (id: string) => void;
  onNavigate: (screen: ScreenId, opts?: NavigateOptions) => void;
}) {
  const item =
    DEMO_COMPARISONS.find((c) => c.id === discrepancyId) ??
    DEMO_COMPARISONS.find((c) => c.status !== 'match')!;
  const isReviewed = reviewedIds.has(item.id);

  return (
    <div className="space-y-5">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate('compare', { comparisonPair: item.datasetPair })}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Compare Data</span>
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[#172B3A]">
                {item.recordId} — {item.field}
              </h2>
              <StatusBadge
                tone={
                  isReviewed ? 'success' : item.status === 'missing' ? 'danger' : 'warning'
                }
              >
                {isReviewed
                  ? 'Marked for review'
                  : item.status === 'missing'
                  ? 'Missing in one source'
                  : 'Confirmed mismatch'}
              </StatusBadge>
            </div>
            <p className="mt-0.5 text-[13px] text-[#475569]">{item.branchName}</p>
          </div>
        </div>

        <Button
          variant={isReviewed ? 'secondary' : 'primary'}
          size="sm"
          onClick={() => onToggleReviewed(item.id)}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{isReviewed ? 'Unmark review flag' : 'Mark for review'}</span>
        </Button>
      </div>

      {/* Confirmed finding */}
      <Panel className="border-[#D7E0E8] bg-white p-4">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5B66]" />
          <div>
            <div className="text-[13px] font-semibold text-[#172B3A]">Confirmed finding</div>
            <p className="mt-1 text-[13px] leading-relaxed text-[#172B3A]">
              {item.confirmedFinding}
            </p>
            <p className="mt-1.5 text-[12px] text-[#475569]">
              Sutra does not automatically overwrite financial records or select one source as
              authoritative.
            </p>
          </div>
        </div>
      </Panel>

      {/* Side-by-side values */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel className="border-l-4 border-l-[#92400E] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-[#475569]">
              Source A
            </span>
            <SourcePill name={item.sourceAName} />
          </div>
          <div className="tabular-nums mt-3 text-2xl font-semibold tracking-tight text-[#172B3A]">
            {item.sourceAValue}
          </div>
          <div className="mt-2 border-t border-[#D7E0E8] pt-2 text-[13px] text-[#475569]">
            Field: <span className="font-medium text-[#172B3A]">{item.field}</span> · Last updated{' '}
            <span className="font-medium text-[#172B3A]">{item.sourceAUpdated}</span>
          </div>
        </Panel>

        <Panel className="border-l-4 border-l-[#0F5B66] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-[#475569]">
              Source B
            </span>
            <SourcePill name={item.sourceBName} />
          </div>
          <div className="tabular-nums mt-3 text-2xl font-semibold tracking-tight text-[#172B3A]">
            {item.sourceBValue}
          </div>
          <div className="mt-2 border-t border-[#D7E0E8] pt-2 text-[13px] text-[#475569]">
            Field: <span className="font-medium text-[#172B3A]">{item.field}</span> · Last updated{' '}
            <span className="font-medium text-[#172B3A]">{item.sourceBUpdated}</span>
          </div>
        </Panel>
      </div>

      {/* Possible Explanations vs Missing Information */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Possible explanations"
            subtitle="Clearly labelled as possibilities, not confirmed facts"
          />
          <div className="space-y-2.5 p-4">
            {item.possibleExplanations.length > 0 ? (
              item.possibleExplanations.map((exp, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 rounded-md border border-[#D7E0E8] bg-[#F5F7FA] p-3 text-[13px] text-[#172B3A]"
                >
                  <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#526071]" />
                  <span>{exp}</span>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-[#475569]">
                Both sources match on this field; no discrepancy explanations are required.
              </p>
            )}
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Information still missing"
            subtitle="Evidence needed before updating any official report"
          />
          <div className="space-y-2.5 p-4">
            {item.missingInformation.length > 0 ? (
              item.missingInformation.map((info, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 rounded-md border border-[#FCD34D] bg-[#FEF3C7] p-3 text-[13px] text-[#92400E]"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#92400E]" />
                  <span>{info}</span>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-[#475569]">
                No additional supporting documentation is currently flagged as missing.
              </p>
            )}
          </div>
        </Panel>
      </div>

      {/* Related Records */}
      <Panel>
        <PanelHeader
          title="Related records"
          subtitle="Every finding traces back to an original record identifier"
        />
        <div className="divide-y divide-[#D7E0E8]">
          {item.relatedRecords.map((rel) => (
            <div
              key={rel.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]"
            >
              <div>
                <span className="font-semibold text-[#172B3A]">{rel.id}</span>
                <span className="mx-2 text-slate-300">·</span>
                <span className="text-[#475569]">{rel.note}</span>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge withIcon tone="neutral">{rel.status}</StatusBadge>
                {rel.id.startsWith('LN-') && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onNavigate('source', { recordId: rel.id })}
                  >
                    View source
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <DemoNoticeBanner compact />
    </div>
  );
}
