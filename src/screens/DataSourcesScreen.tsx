import { useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  Button,
  DemoNoticeBanner,
  Panel,
  PanelHeader,
  StatusBadge,
} from '../components/ui';
import { DEMO_DATA_SOURCES } from '../data/sutraData';
import type { ScreenId } from '../types';

export function DataSourcesScreen({
  onNavigate,
  onNotify,
}: {
  onNavigate: (screen: ScreenId) => void;
  onNotify: (msg: string) => void;
}) {
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const handleRecheck = (id: string, name: string) => {
    setCheckingId(id);
    window.setTimeout(() => {
      setCheckingId(null);
      onNotify(`Checked simulated status for ${name}. No new batch received.`);
    }, 550);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-[#123B52]">Data sources</h2>
          <p className="mt-0.5 text-[13px] text-[#475569]">
            Simulated connections representing the institutional systems Sutra reads from.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => onNavigate('compare')}>
          Compare sources
        </Button>
      </div>

      <DemoNoticeBanner />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {DEMO_DATA_SOURCES.map((src) => {
          const isChecking = checkingId === src.id;
          return (
            <Panel key={src.id} className="flex flex-col justify-between">
              <div>
                <PanelHeader
                  title={src.name}
                  subtitle={src.syncOwner}
                  action={
                    <StatusBadge withIcon tone={src.status === 'connected' ? 'success' : 'warning'}>
                      {src.status === 'connected' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <AlertCircle className="h-3 w-3" />
                      )}
                      {src.status === 'connected' ? 'Connected (Demo)' : 'Partial sync'}
                    </StatusBadge>
                  }
                />
                <div className="space-y-3 p-4 text-[13px]">
                  <p className="text-[#475569]">{src.description}</p>

                  <dl className="grid grid-cols-2 gap-2 rounded-md border border-[#D7E0E8] bg-[#F5F7FA] p-3">
                    <div>
                      <dt className="text-[12px] text-[#526071]">Last updated</dt>
                      <dd className="mt-0.5 font-medium text-[#172B3A]">{src.lastSync}</dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#526071]">Freshness</dt>
                      <dd className="mt-0.5 font-medium text-[#172B3A]">{src.freshness}</dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#526071]">Records in demo</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-[#172B3A]">
                        {src.recordCount.toLocaleString('en-IN')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#526071]">Access mode</dt>
                      <dd className="mt-0.5 font-medium text-[#172B3A]">Read-only</dd>
                    </div>
                  </dl>

                  <div>
                    <div className="mb-1.5 text-[12px] font-medium text-[#526071]">
                      Available information
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {src.categories.map((cat) => (
                        <span
                          key={cat}
                          className="rounded border border-[#D7E0E8] bg-white px-2 py-0.5 text-[12px] text-[#475569]"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                  </div>

                  {src.issue && (
                    <div className="flex items-start gap-2 rounded-md border border-[#FCD34D] bg-[#FEF3C7] px-3 py-2 text-[12px] text-[#92400E]">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#92400E]" />
                      <span>{src.issue}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#D7E0E8] px-4 py-2.5">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={isChecking}
                  onClick={() => handleRecheck(src.id, src.shortName)}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                  <span>{isChecking ? 'Checking...' : 'Check status'}</span>
                </Button>
              </div>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
