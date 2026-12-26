export type ScreenId =
  | 'dashboard'
  | 'ask'
  | 'results'
  | 'source'
  | 'compare'
  | 'discrepancy'
  | 'reports'
  | 'sources'
  | 'help'
  | 'settings'
  | 'profile';

export type BranchId =
  | 'all'
  | 'BR-GJ-01'
  | 'BR-GJ-02'
  | 'BR-GJ-03'
  | 'BR-GJ-04'
  | 'BR-GJ-05'
  | 'BR-GJ-06';

export type LoanType = 'Home Loan' | 'Business Loan' | 'Personal Loan' | 'Vehicle Loan' | 'Education Loan';

export type LoanStatus =
  | 'Pending Verification'
  | 'Pending Documents'
  | 'Pending Approval'
  | 'Sanctioned'
  | 'Disbursed';

export type DataSourceId = 'cbs' | 'lms' | 'crm' | 'mis';

export interface Branch {
  id: Exclude<BranchId, 'all'>;
  name: string;
  cityArea: string;
  manager: string;
  outstandingAmount: number;
  monthlyTarget: number;
  disbursedThisMonth: number;
}

export interface LoanApplication {
  id: string;
  applicantRef: string;
  branchId: Exclude<BranchId, 'all'>;
  branchName: string;
  loanType: LoanType;
  requestedAmount: number;
  outstandingAmount: number;
  applicationDate: string; // ISO YYYY-MM-DD
  status: LoanStatus;
  pendingDays: number;
  lastUpdated: string;
  sourceId: DataSourceId;
  notes: string;
}

export interface DataSourceRecord {
  id: DataSourceId;
  name: string;
  shortName: string;
  status: 'connected' | 'partial';
  lastSync: string;
  freshness: string;
  categories: string[];
  recordCount: number;
  description: string;
  issue: string | null;
  syncOwner: string;
}

export type ComparisonStatus = 'match' | 'diff' | 'missing';

export interface ComparisonRecord {
  id: string;
  datasetPair: 'mis-vs-lms' | 'cbs-vs-mis';
  recordId: string;
  branchName: string;
  field: string;
  sourceAName: string;
  sourceAValue: string;
  sourceAUpdated: string;
  sourceBName: string;
  sourceBValue: string;
  sourceBUpdated: string;
  status: ComparisonStatus;
  differenceSummary: string;
  confirmedFinding: string;
  possibleExplanations: string[];
  missingInformation: string[];
  relatedRecords: { id: string; note: string; status: string }[];
}

export interface ReportSummary {
  id: string;
  title: string;
  category: string;
  period: string;
  updatedAt: string;
  sourceLabel: string;
  description: string;
  defaultComparison?: 'mis-vs-lms' | 'cbs-vs-mis';
}

export interface QueryHistoryItem {
  id: string;
  query: string;
  timestamp: string;
  resultCount: number;
  sourceLabel: string;
}

export interface WorkspacePreferences {
  defaultBranch: BranchId;
  compactTables: boolean;
  showIndianCompact: boolean;
  language: 'en' | 'gu' | 'hi';
}

export interface NavigateOptions {
  query?: string;
  branch?: BranchId;
  recordId?: string;
  discrepancyId?: string;
  comparisonPair?: 'mis-vs-lms' | 'cbs-vs-mis';
}
