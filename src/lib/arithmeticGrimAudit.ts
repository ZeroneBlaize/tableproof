import type { ParsedTable, TableIssue } from '../types';

function parseNumeric(cell: string): number | null {
  const cleaned = cell.replace(/[,%*()\s]/g, '').replace(/\$/g, '');
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

function countDecimals(cell: string): number | null {
  const cleaned = cell.replace(/[,%*()\s]/g, '');
  const m = cleaned.match(/^[+-]?\d+(?:\.(\d+))?$/);
  if (!m) return null;
  return m[1] ? m[1].length : 0;
}

/** GRIM test (Brown & Heathers 2017): checks if rounded mean is mathematically feasible for integer-scale data of size N. */
export function checkGrimFeasible(mean: number, n: number, decimals: number): boolean {
  if (!Number.isInteger(n) || n <= 0) return true;
  const scale = 10 ** decimals;
  const low = Math.floor((mean - 0.5 / scale) * n + 1e-9);
  const high = Math.ceil((mean + 0.5 / scale) * n - 1e-9);
  for (let s = low; s <= high; s++) {
    const candidate = s / n;
    if (candidate.toFixed(decimals) === mean.toFixed(decimals)) return true;
  }
  return false;
}

export function auditTableArithmeticAndGrim(
  table: ParsedTable,
  sumTolerance = 0.15,
): { issues: TableIssue[]; grimChecked: number } {
  const issues: TableIssue[] = [];
  let grimChecked = 0;

  // 1. Total / Sum rows (including % columns summing to 100%)
  const totalIdx = table.rows.findIndex((r) => /^(?:total|sum|all)\b/i.test((r[0] ?? '').trim()));
  for (let c = 1; c < table.headers.length; c++) {
    const hdr = table.headers[c] ?? '';
    const isPctCol = /%|percent|share/i.test(hdr);
    const isNonAdditiveCol = /\b(?:mean|avg|average|median|sd|std|se|ratio|rate|index|cuf|score|p[- ]?val)\b/i.test(hdr);
    const bodyRows = totalIdx >= 0 ? table.rows.slice(0, totalIdx) : table.rows;
    const nums = bodyRows.map((r) => parseNumeric(r[c] ?? '')).filter((n): n is number => n !== null);

    if (totalIdx >= 0 && nums.length >= 2 && !isNonAdditiveCol) {
      const stated = parseNumeric(table.rows[totalIdx][c] ?? '');
      if (stated !== null) {
        const computed = nums.reduce((a, b) => a + b, 0);
        const tol = isPctCol ? Math.max(sumTolerance, 0.25) : sumTolerance;
        if (Math.abs(computed - stated) > tol) {
          issues.push({
            ruleId: 'TAB-SUM-001',
            category: 'sum',
            severity: 'fail',
            tableId: table.id,
            location: `Total / ${hdr}`,
            message: `Column sum mismatch in "${hdr}": items sum to ${computed.toFixed(2)}, but Total row reports ${stated.toFixed(2)}.`,
            expected: computed.toFixed(2),
          });
        }
      }
    } else if (isPctCol && nums.length >= 2 && totalIdx === -1) {
      const computed = nums.reduce((a, b) => a + b, 0);
      if (computed > 95 && computed < 105 && Math.abs(computed - 100) > Math.max(sumTolerance, 0.35)) {
        issues.push({
          ruleId: 'TAB-PCT-001',
          category: 'sum',
          severity: 'warn',
          tableId: table.id,
          location: hdr,
          message: `Percentage column "${hdr}" sums to ${computed.toFixed(2)}% instead of 100.0%.`,
          expected: '100.00%',
        });
      }
    }

    // 2. Column decimal-place consistency (skip parenthesized SE rows & mixed integer/N cols)
    const decCounts = new Set<number>();
    for (const r of bodyRows) {
      const val = (r[c] ?? '').trim();
      if (!val || /^\(/.test(val) || !val.includes('.')) continue;
      const d = countDecimals(val);
      if (d !== null && d > 0) decCounts.add(d);
    }
    if (decCounts.size >= 2) {
      issues.push({
        ruleId: 'TAB-DEC-001',
        category: 'decimal',
        severity: 'warn',
        tableId: table.id,
        location: hdr,
        message: `Mixed decimal precision inside column "${hdr}" (${[...decCounts].sort().join(', ')} decimal places).`,
        expected: `Uniform ${Math.max(...decCounts)} decimal places`,
      });
    }
  }

  // 3. GRIM check when table contains an N column and a Mean column
  const nCol = table.headers.findIndex((h) => /^n$/i.test(h.trim()));
  const meanCol = table.headers.findIndex((h) => /^mean\b/i.test(h.trim()));
  if (nCol >= 0 && meanCol >= 0) {
    for (const row of table.rows) {
      if (/^(?:total|sum)/i.test(row[0] ?? '')) continue;
      const nVal = parseNumeric(row[nCol] ?? '');
      const meanRaw = (row[meanCol] ?? '').trim().split(/\s+/)[0] ?? '';
      const meanVal = parseNumeric(meanRaw);
      const dec = countDecimals(meanRaw);
      if (nVal !== null && Number.isInteger(nVal) && nVal > 0 && nVal <= 100 && meanVal !== null && dec !== null && dec >= 2) {
        grimChecked += 1;
        if (!checkGrimFeasible(meanVal, nVal, dec)) {
          issues.push({
            ruleId: 'TAB-GRIM-001',
            category: 'grim',
            severity: 'fail',
            tableId: table.id,
            location: `${row[0]} / ${table.headers[meanCol]}`,
            message: `GRIM impossibility: mean ${meanRaw} is mathematically unreachable from integer responses with N = ${nVal}.`,
          });
        }
      }
    }
  }

  return { issues, grimChecked };
}
