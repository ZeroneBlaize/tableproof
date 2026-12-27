import type { ParsedTable, TableIssue } from '../types';

/** Abramowitz & Stegun 7.1.26 complementary error function approximation (max err < 1.5e-7). */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const val = poly * Math.exp(-z * z);
  return x >= 0 ? val : 2 - val;
}

export function twoTailedPFromZ(z: number): number {
  return erfc(Math.abs(z) / Math.SQRT2);
}

export interface StarLegend {
  s1: number; // *
  s2: number; // **
  s3: number; // ***
}

export function parseStarLegend(notes: string): StarLegend {
  const def: StarLegend = { s1: 0.1, s2: 0.05, s3: 0.01 };
  const m1 = notes.match(/(?<!\*)\*(?!\*)\s*p\s*<\s*(0?\.\d+)/i);
  const m2 = notes.match(/(?<!\*)\*\*(?!\*)\s*p\s*<\s*(0?\.\d+)/i);
  const m3 = notes.match(/\*\*\*\s*p\s*<\s*(0?\.\d+)/i);
  return {
    s1: m1 ? Number.parseFloat(m1[1]) : def.s1,
    s2: m2 ? Number.parseFloat(m2[1]) : def.s2,
    s3: m3 ? Number.parseFloat(m3[1]) : def.s3,
  };
}

export function expectedStars(p: number, legend: StarLegend): string {
  if (p < legend.s3) return '***';
  if (p < legend.s2) return '**';
  if (p < legend.s1) return '*';
  return '';
}

export function auditTableStarsAndPValues(table: ParsedTable): { issues: TableIssue[]; checked: number } {
  const issues: TableIssue[] = [];
  const legend = parseStarLegend(table.notes);
  let checked = 0;

  // 1. Check explicit p-value column validity
  const pCols = table.headers
    .map((h, idx) => ({ h, idx }))
    .filter(({ h }) => /^(?:p|p[- ]?val(?:ue)?|prob\.?)$/i.test(h.trim()));

  for (const row of table.rows) {
    for (const { idx } of pCols) {
      const cell = (row[idx] ?? '').trim();
      const num = Number.parseFloat(cell.replace(/[*<>=\s]/g, ''));
      if (!Number.isFinite(num)) continue;
      if (num < 0 || num > 1) {
        issues.push({
          ruleId: 'TAB-PVAL-001',
          category: 'pvalue',
          severity: 'fail',
          tableId: table.id,
          location: `${row[0] || 'Row'} / ${table.headers[idx]}`,
          message: `Invalid p-value "${cell}" outside [0, 1].`,
        });
      }
    }
  }

  // 2. Check stacked coefficient + parenthesized (SE) rows for star mismatches
  for (let r = 0; r < table.rows.length - 1; r++) {
    const coefRow = table.rows[r];
    const seRow = table.rows[r + 1];
    for (let c = 1; c < Math.min(coefRow.length, seRow.length); c++) {
      const coefRaw = (coefRow[c] ?? '').trim();
      const seRaw = (seRow[c] ?? '').trim();
      const cm = coefRaw.match(/^([+-]?\d+(?:\.\d+)?)(\*{0,3})$/);
      const sm = seRaw.match(/^\(\s*(\d+(?:\.\d+)?)\s*\)$/);
      if (!cm || !sm) continue;

      const coef = Number.parseFloat(cm[1]);
      const actualStars = cm[2];
      const se = Number.parseFloat(sm[1]);
      if (!Number.isFinite(coef) || !Number.isFinite(se) || se <= 0) continue;

      const z = Math.abs(coef / se);
      const p = twoTailedPFromZ(z);
      const exp = expectedStars(p, legend);
      checked += 1;

      if (actualStars !== exp) {
        issues.push({
          ruleId: 'TAB-STAR-001',
          category: 'star',
          severity: 'fail',
          tableId: table.id,
          location: `${coefRow[0] || `Row ${r + 1}`} / ${table.headers[c] || `Col ${c + 1}`}`,
          message: `Significance star mismatch: "${coefRaw}" with SE (${seRaw}) gives z=${z.toFixed(2)}, two-tailed p=${p.toFixed(4)} → expected "${exp || 'none'}".`,
          expected: `${cm[1]}${exp}`,
        });
      }
    }
  }

  return { issues, checked };
}
