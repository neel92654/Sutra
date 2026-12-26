import { BookOpen, Building2, Mail, ShieldCheck, User } from 'lucide-react';
import {
  Button,
  DemoNoticeBanner,
  Panel,
  PanelHeader,
  StatusBadge,
} from '../components/ui';
import { DEMO_BRANCHES, DEMO_USER } from '../data/sutraData';
import type { BranchId, WorkspacePreferences } from '../types';

const GLOSSARY = [
  {
    term: 'Pending over 7 days',
    desc: 'Loan applications that have not yet been sanctioned, disbursed, or closed more than seven calendar days after submission.',
  },
  {
    term: 'Outstanding amount',
    desc: 'Total principal loan balance currently owed across active accounts in the Core Banking snapshot.',
  },
  {
    term: 'Value difference',
    desc: 'A record that appears in both reports, but with different values (for example, status or balance). Neither source is automatically assumed correct.',
  },
  {
    term: 'Missing record',
    desc: 'A record present in one report snapshot that does not appear in the comparison extract.',
  },
];

export function HelpScreen() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[22px] font-semibold tracking-tight text-[#123B52]">Help and support</h2>
        <p className="mt-0.5 text-[13px] text-[#475569]">
          Plain-language guidance for using Sutra in daily branch and operations workflows.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="How to get the most from Sutra" />
          <div className="space-y-3 p-4 text-[13px] text-[#172B3A]">
            <div className="flex items-start gap-2.5">
              <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5B66]" />
              <div>
                <div className="font-semibold text-[#172B3A]">1. Ask in everyday language</div>
                <p className="mt-0.5 text-[#475569]">
                  Type questions like &ldquo;Show me all loan applications pending for more than
                  seven days.&rdquo; No technical terms or report codes are required.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5B66]" />
              <div>
                <div className="font-semibold text-[#172B3A]">2. Always verify the source</div>
                <p className="mt-0.5 text-[#475569]">
                  Every answer shows which system it came from and when that data was last updated.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5B66]" />
              <div>
                <div className="font-semibold text-[#172B3A]">3. Compare before reporting</div>
                <p className="mt-0.5 text-[#475569]">
                  When two reports disagree, open Compare Data to see the exact records behind the
                  difference and mark items for review.
                </p>
              </div>
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Plain-language glossary" />
          <div className="divide-y divide-[#D7E0E8]">
            {GLOSSARY.map((item) => (
              <div key={item.term} className="px-4 py-3 text-[13px]">
                <div className="font-semibold text-[#172B3A]">{item.term}</div>
                <p className="mt-0.5 text-[#475569]">{item.desc}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <DemoNoticeBanner compact />
    </div>
  );
}

export function SettingsScreen({
  prefs,
  onChange,
  onNotify,
}: {
  prefs: WorkspacePreferences;
  onChange: (next: WorkspacePreferences) => void;
  onNotify: (msg: string) => void;
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h2 className="text-[22px] font-semibold tracking-tight text-[#123B52]">Settings</h2>
        <p className="mt-0.5 text-[13px] text-[#475569]">
          Display and workspace preferences. Changes apply immediately in this session.
        </p>
      </div>

      <Panel>
        <PanelHeader title="Display preferences" />
        <div className="divide-y divide-[#D7E0E8]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <div className="text-[13px] font-medium text-[#172B3A]">Default branch scope</div>
              <div className="text-[13px] text-[#475569]">
                Pre-selected branch filter when opening Ask Sutra.
              </div>
            </div>
            <select
              aria-label="Default branch scope"
              value={prefs.defaultBranch}
              onChange={(e) => {
                onChange({ ...prefs, defaultBranch: e.target.value as BranchId });
                onNotify('Updated default branch scope.');
              }}
              className="rounded-md border border-[#718096] bg-white px-3 py-1.5 text-[13px] text-[#172B3A]"
            >
              <option value="all">All Gujarat branches (6)</option>
              {DEMO_BRANCHES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <div className="text-[13px] font-medium text-[#172B3A]">Compact data tables</div>
              <div className="text-[13px] text-[#475569]">
                Reduce row padding so more financial records fit on screen.
              </div>
            </div>
            <Button
              size="sm"
              variant={prefs.compactTables ? 'primary' : 'secondary'}
              onClick={() => {
                onChange({ ...prefs, compactTables: !prefs.compactTables });
                onNotify(prefs.compactTables ? 'Switched to comfortable row spacing.' : 'Switched to compact row spacing.');
              }}
            >
              {prefs.compactTables ? 'Compact: On' : 'Compact: Off'}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <div className="text-[13px] font-medium text-[#172B3A]">
                Lakh / crore shorthand in tables
              </div>
              <div className="text-[13px] text-[#475569]">
                Show ₹12.50 lakh instead of ₹12,50,000 in table columns. Exact values always appear
                in expanded details and exports.
              </div>
            </div>
            <Button
              size="sm"
              variant={prefs.showIndianCompact ? 'primary' : 'secondary'}
              onClick={() => {
                onChange({ ...prefs, showIndianCompact: !prefs.showIndianCompact });
                onNotify(
                  prefs.showIndianCompact
                    ? 'Tables will display exact ₹ amounts.'
                    : 'Tables will display lakh/crore shorthand.'
                );
              }}
            >
              {prefs.showIndianCompact ? 'Shorthand: On' : 'Exact ₹: On'}
            </Button>
          </div>
        </div>
      </Panel>

      <Panel className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold text-[#123B52]">
              Interface language (optional)
            </div>
            <p className="mt-1 text-[13px] text-[#475569]">
              English is the default complete interface. Gujarati and Hindi script fonts are loaded
              for future localisation; translated copy is not simulated here.
            </p>
          </div>
          <select
            aria-label="Interface language"
            value={prefs.language}
            onChange={(e) => {
              const lang = e.target.value as 'en' | 'gu' | 'hi';
              onChange({ ...prefs, language: lang });
              onNotify(
                lang === 'en'
                  ? 'Language set to English.'
                  : lang === 'gu'
                  ? 'Selected ગુજરાતી (Gujarati) — full translation planned for a future phase.'
                  : 'Selected हिन्दी (Hindi) — full translation planned for a future phase.'
              );
            }}
            className="rounded-md border border-[#718096] bg-white px-3 py-1.5 text-[13px] text-[#172B3A]"
          >
            <option value="en">English (Default)</option>
            <option value="gu">ગુજરાતી (Gujarati — Planned)</option>
            <option value="hi">हिन्दी (Hindi — Planned)</option>
          </select>
        </div>
        <div className="mt-3 border-t border-[#D7E0E8] pt-3 text-[12px] text-[#475569]">
          Region: <strong className="text-[#172B3A]">Gujarat, India</strong> · Timezone:{' '}
          <strong className="text-[#172B3A]">Asia/Kolkata (IST)</strong> · Format:{' '}
          <strong className="text-[#172B3A]">DD MMM YYYY · ₹ (Indian notation)</strong>
        </div>
      </Panel>
    </div>
  );
}

export function ProfileScreen() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h2 className="text-[22px] font-semibold tracking-tight text-[#123B52]">User profile</h2>
        <p className="mt-0.5 text-[13px] text-[#475569]">
          Simulated employee profile and authorised data scope.
        </p>
      </div>

      <Panel className="p-5">
        <div className="flex items-center gap-4 border-b border-[#D7E0E8] pb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E6F2F3] text-sm font-semibold text-[#0F5B66]">
            {DEMO_USER.initials}
          </div>
          <div>
            <div className="text-base font-semibold text-[#172B3A]">{DEMO_USER.name}</div>
            <div className="text-[13px] text-[#475569]">{DEMO_USER.role}</div>
          </div>
          <div className="ml-auto">
            <StatusBadge withIcon tone="info">Demo profile</StatusBadge>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <User className="mt-0.5 h-3.5 w-3.5 text-[#526071]" />
            <div>
              <dt className="text-[#526071]">Employee ID</dt>
              <dd className="mt-0.5 font-medium text-[#172B3A]">{DEMO_USER.employeeId}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Mail className="mt-0.5 h-3.5 w-3.5 text-[#526071]" />
            <div>
              <dt className="text-[#526071]">Email</dt>
              <dd className="mt-0.5 font-medium text-[#172B3A]">{DEMO_USER.email}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Building2 className="mt-0.5 h-3.5 w-3.5 text-[#526071]" />
            <div>
              <dt className="text-[#526071]">Department</dt>
              <dd className="mt-0.5 font-medium text-[#172B3A]">{DEMO_USER.department}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 text-[#526071]" />
            <div>
              <dt className="text-[#526071]">Authorised Data Scope</dt>
              <dd className="mt-0.5 font-medium text-[#172B3A]">{DEMO_USER.zone} (6 Demo Branches)</dd>
            </div>
          </div>
        </dl>
      </Panel>
    </div>
  );
}
