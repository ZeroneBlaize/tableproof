export interface ParsedTable {
  id: string;
  index: number;
  label: string;
  caption: string;
  headers: string[];
  rows: string[][];
  notes: string;
  format: 'latex' | 'markdown';
}

export interface TableIssue {
  ruleId: string;
  category: 'star' | 'sum' | 'grim' | 'decimal' | 'drift' | 'pvalue';
  severity: 'fail' | 'warn';
  tableId: string;
  location: string;
  message: string;
  expected?: string;
}

export interface DriftCheck {
  tableId: string;
  quotedValue: string;
  proseContext: string;
  matchedInTable: boolean;
  closestCell?: string;
}

export interface TableProofReport {
  tables: ParsedTable[];
  issues: TableIssue[];
  driftChecks: DriftCheck[];
  starChecked: number;
  grimChecked: number;
  failCount: number;
  warnCount: number;
  score: number;
  verdict: 'PASS' | 'WARN' | 'FAIL';
}
