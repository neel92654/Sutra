import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import { Toast } from './components/ui';
import { DEMO_COMPARISONS, EXAMPLE_PROMPTS, INITIAL_QUERY_HISTORY } from './data/sutraData';
import { runLocalQuery } from './lib/queryEngine';
import { AskSutraScreen } from './screens/AskSutraScreen';
import { CompareDataScreen } from './screens/CompareDataScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { DataSourcesScreen } from './screens/DataSourcesScreen';
import { DiscrepancyDetailsScreen } from './screens/DiscrepancyDetailsScreen';
import { QueryResultsScreen } from './screens/QueryResultsScreen';
import { ReportsInsightsScreen } from './screens/ReportsInsightsScreen';
import { HelpScreen, ProfileScreen, SettingsScreen } from './screens/SecondaryScreens';
import { SourceDetailsScreen } from './screens/SourceDetailsScreen';
import type {
  BranchId,
  NavigateOptions,
  QueryHistoryItem,
  ScreenId,
  WorkspacePreferences,
} from './types';

const VALID_SCREENS: ScreenId[] = [
  'dashboard',
  'ask',
  'results',
  'source',
  'compare',
  'discrepancy',
  'reports',
  'sources',
  'help',
  'settings',
  'profile',
];

function getScreenFromHash(): ScreenId {
  const raw = window.location.hash.replace('#/', '').replace('#', '').split('?')[0];
  return VALID_SCREENS.includes(raw as ScreenId) ? (raw as ScreenId) : 'dashboard';
}

export function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>(getScreenFromHash);
  const [activeQuery, setActiveQuery] = useState<string>(EXAMPLE_PROMPTS[0]);
  const [activeBranch, setActiveBranch] = useState<BranchId>('all');
  const [activeRecordId, setActiveRecordId] = useState<string>('LN-2026-101');
  const [activeDiscrepancyId, setActiveDiscrepancyId] = useState<string>('cmp-1');
  const [comparisonPair, setComparisonPair] = useState<'mis-vs-lms' | 'cbs-vs-mis'>('mis-vs-lms');
  const [queryHistory, setQueryHistory] = useState<QueryHistoryItem[]>(INITIAL_QUERY_HISTORY);
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(() => new Set());
  const [prefs, setPrefs] = useState<WorkspacePreferences>({
    defaultBranch: 'all',
    compactTables: false,
    showIndianCompact: false,
    language: 'en',
  });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      setActiveScreen(getScreenFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current !== null) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  const navigate = useCallback((screen: ScreenId, opts?: NavigateOptions) => {
    if (opts?.query !== undefined) setActiveQuery(opts.query);
    if (opts?.branch !== undefined) setActiveBranch(opts.branch);
    if (opts?.recordId !== undefined) setActiveRecordId(opts.recordId);
    if (opts?.discrepancyId !== undefined) setActiveDiscrepancyId(opts.discrepancyId);
    if (opts?.comparisonPair !== undefined) setComparisonPair(opts.comparisonPair);
    window.location.hash = `#/${screen}`;
    setActiveScreen(screen);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleRunQuery = useCallback(
    (rawQuery: string, branch?: BranchId) => {
      const cleaned = rawQuery.trim() || EXAMPLE_PROMPTS[0];
      const scope = branch ?? prefs.defaultBranch;
      const result = runLocalQuery(cleaned, scope);

      setActiveQuery(cleaned);
      setActiveBranch(scope);
      setQueryHistory((prev) => {
        const filtered = prev.filter((item) => item.query.toLowerCase() !== cleaned.toLowerCase());
        const next: QueryHistoryItem = {
          id: `qh-${Date.now()}`,
          query: cleaned,
          timestamp: 'Just now',
          resultCount: result.records.length,
          sourceLabel: result.sourceIds
            .map((s) => (s === 'cbs' ? 'CBS' : s === 'lms' ? 'LMS' : 'MIS'))
            .join(' + ') + ' (Demo)',
        };
        return [next, ...filtered].slice(0, 8);
      });
      navigate('results', { query: cleaned, branch: scope });
    },
    [navigate, prefs.defaultBranch]
  );

  const toggleReviewed = useCallback(
    (id: string) => {
      setReviewedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
          notify('Removed review flag from record.');
        } else {
          next.add(id);
          notify('Marked record for review.');
        }
        return next;
      });
    },
    [notify]
  );

  const openIssueCount = DEMO_COMPARISONS.filter(
    (c) => c.status !== 'match' && !reviewedIds.has(c.id)
  ).length;

  return (
    <AppShell
      activeScreen={activeScreen}
      onNavigate={(screen) => navigate(screen)}
      openIssueCount={openIssueCount}
    >
      {activeScreen === 'dashboard' && (
        <DashboardScreen
          queryHistory={queryHistory}
          reviewedIds={reviewedIds}
          onRunQuery={(q) => handleRunQuery(q)}
          onNavigate={navigate}
        />
      )}
      {activeScreen === 'ask' && (
        <AskSutraScreen
          defaultBranch={prefs.defaultBranch}
          queryHistory={queryHistory}
          onRunQuery={handleRunQuery}
        />
      )}
      {activeScreen === 'results' && (
        <QueryResultsScreen
          query={activeQuery}
          branchFilter={activeBranch}
          compactTables={prefs.compactTables}
          showIndianCompact={prefs.showIndianCompact}
          onRunQuery={handleRunQuery}
          onNavigate={navigate}
          onNotify={notify}
        />
      )}
      {activeScreen === 'source' && (
        <SourceDetailsScreen
          recordId={activeRecordId}
          onNavigate={navigate}
          onNotify={notify}
        />
      )}
      {activeScreen === 'compare' && (
        <CompareDataScreen
          initialPair={comparisonPair}
          reviewedIds={reviewedIds}
          onNavigate={navigate}
          onNotify={notify}
        />
      )}
      {activeScreen === 'discrepancy' && (
        <DiscrepancyDetailsScreen
          discrepancyId={activeDiscrepancyId}
          reviewedIds={reviewedIds}
          onToggleReviewed={toggleReviewed}
          onNavigate={navigate}
        />
      )}
      {activeScreen === 'reports' && (
        <ReportsInsightsScreen
          showIndianCompact={prefs.showIndianCompact}
          onNavigate={navigate}
          onNotify={notify}
        />
      )}
      {activeScreen === 'sources' && (
        <DataSourcesScreen onNavigate={(s) => navigate(s)} onNotify={notify} />
      )}
      {activeScreen === 'help' && <HelpScreen />}
      {activeScreen === 'settings' && (
        <SettingsScreen prefs={prefs} onChange={setPrefs} onNotify={notify} />
      )}
      {activeScreen === 'profile' && <ProfileScreen />}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}

export default App;
