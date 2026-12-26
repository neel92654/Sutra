import { useState } from 'react';
import { ArrowRight, Clock, Database, GitCompareArrows, Layers, TrendingUp } from 'lucide-react';
import {
  DemoNoticeBanner,
  Panel,
  PanelHeader,
  QueryInput,
  SourcePill,
} from '../components/ui';
import { DEMO_BRANCHES, DEMO_DATA_SOURCES, EXAMPLE_PROMPTS } from '../data/sutraData';
import type { BranchId, QueryHistoryItem } from '../types';

const TASK_GROUPS = [
  {
    title: 'Pending applications',
    icon: Clock,
    prompts: [
      'Show me all pending loan applications.',
      'Show me all loan applications pending for more than seven days.',
    ],
  },
  {
    title: 'Compare & verify',
    icon: GitCompareArrows,
    prompts: [
      'Why do these two reports show different outstanding amounts?',
      'Show me the records responsible for this discrepancy.',
    ],
  },
  {
    title: 'Branch summaries',
    icon: TrendingUp,
    prompts: [
      'Which branches have the highest number of pending applications?',
      "Summarise this month's branch performance.",
    ],
  },
];

export function AskSutraScreen({
  defaultBranch,
  queryHistory,
  onRunQuery,
}: {
  defaultBranch: BranchId;
  queryHistory: QueryHistoryItem[];
  onRunQuery: (query: string, branch?: BranchId) => void;
}) {
  const [query, setQuery] = useState('');
  const [branch, setBranch] = useState<BranchId>(defaultBranch);

  const handleSubmit = (text?: string) => {
    const finalQuery = (text ?? query).trim() || EXAMPLE_PROMPTS[0];
    onRunQuery(finalQuery, branch);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-2">
      {/* Notion-inspired calm natural-language entry */}
      <div className="space-y-1.5 text-center sm:text-left">
        <h2 className="text-[24px] font-semibold tracking-tight text-[#123B52]">
          What would you like to understand today?
        </h2>
        <p className="text-sm text-[#475569]">
          Ask in plain language. Sutra retrieves matching records and shows where every figure came
          from.
        </p>
      </div>

      <Panel className="p-4 sm:p-5">
        <QueryInput
          value={query}
          onChange={setQuery}
          onSubmit={() => handleSubmit()}
          size="lg"
          autoFocus
          placeholder="Example: Show me all loan applications pending for more than seven days in Vadodara."
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#D7E0E8] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="ask-branch-scope"
              className="flex items-center gap-1.5 text-[13px] font-medium text-[#475569]"
            >
              <Layers className="h-3.5 w-3.5 text-[#526071]" />
              Branch scope:
            </label>
            <select
              id="ask-branch-scope"
              value={branch}
              onChange={(e) => setBranch(e.target.value as BranchId)}
              className="rounded-md border border-[#D7E0E8] bg-[#F5F7FA] px-2.5 py-1 text-[13px] font-medium text-[#172B3A] hover:border-[#718096]"
            >
              <option value="all">All Gujarat branches (6)</option>
              {DEMO_BRANCHES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-[#526071]" />
            <span className="text-[12px] text-[#475569]">
              Searching {DEMO_DATA_SOURCES.length} simulated sources
            </span>
          </div>
        </div>
      </Panel>

      {/* Guided task prompts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {TASK_GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <Panel key={group.title} className="p-4">
              <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-[#172B3A]">
                <Icon className="h-3.5 w-3.5 text-[#0F5B66]" />
                <span>{group.title}</span>
              </div>
              <div className="space-y-2">
                {group.prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSubmit(prompt)}
                    className="group flex w-full items-start justify-between gap-2 rounded-md border border-[#D7E0E8] bg-[#F5F7FA] px-3 py-2 text-left text-[13px] text-[#172B3A] transition-colors hover:border-[#0F5B66] hover:bg-[#E6F2F3] hover:text-[#0F5B66]"
                  >
                    <span>{prompt}</span>
                    <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-[#526071] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F5B66]" />
                  </button>
                ))}
              </div>
            </Panel>
          );
        })}
      </div>

      {/* Recent queries + Sources included */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Panel className="md:col-span-2">
          <PanelHeader title="Recent searches" />
          <div className="divide-y divide-[#D7E0E8]">
            {queryHistory.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSubmit(item.query)}
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F5F7FA]"
              >
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-[#172B3A]">
                    {item.query}
                  </div>
                  <div className="text-[12px] text-[#475569]">
                    {item.resultCount} records · {item.sourceLabel}
                  </div>
                </div>
                <span className="shrink-0 text-[12px] text-[#526071]">{item.timestamp}</span>
              </button>
            ))}
          </div>
        </Panel>

        <Panel className="p-4">
          <h3 className="text-[13px] font-semibold text-[#172B3A]">Connected sources</h3>
          <p className="mt-1 text-[12px] text-[#475569]">
            Answers always cite the originating demo source and timestamp.
          </p>
          <div className="mt-3 flex flex-col gap-1.5">
            {DEMO_DATA_SOURCES.map((src) => (
              <SourcePill key={src.id} name={src.shortName} updated={src.freshness} />
            ))}
          </div>
        </Panel>
      </div>

      <DemoNoticeBanner compact />
    </div>
  );
}
