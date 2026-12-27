import type { DriftCheck, ParsedTable, TableIssue, TableProofReport } from '../types';
import { auditTableArithmeticAndGrim } from './arithmeticGrimAudit';
import { auditTableStarsAndPValues } from './starMathAudit';
import { parseAllTables } from './tableParser';

function extractNumbers(s: string): string[] {
  const hits = s.match(/\d+(?:\.\d+)?%?/g) ?? [];
  return hits.map((h) => h.trim());
}

export function auditProseToTableDrift(
  manuscript: string,
  tables: ParsedTable[],
): { driftChecks: DriftCheck[]; issues: TableIssue[] } {
  const driftChecks: DriftCheck[] = [];
  const issues: TableIssue[] = [];

  // Remove table blocks so prose scanner only scans narrative sentences
  const prose = manuscript
    .replace(/\\begin\{table\*?\}[\s\S]*?\\end\{table\*?\}/g, '')
    .split(/\r?\n/)
    .filter((ln) => !ln.trim().startsWith('|'))
    .join('\n');

  const sentences = prose.split(/(?<=[.!?])\s+|\n+/);
  for (const rawSent of sentences) {
    const sent = rawSent.replace(/\s+/g, ' ').trim();
    const refRe = /\bTable[\s~]+(?:\\ref\{([^}]+)\}|(\d+)\b)/gi;
    const refHits = [...sent.matchAll(refRe)];
    if (refHits.length === 0) continue;

    for (let k = 0; k < refHits.length; k++) {
      const refM = refHits[k];
      const clauseStart = refM.index ?? 0;
      const clauseEnd = k + 1 < refHits.length ? (refHits[k + 1].index ?? sent.length) : sent.length;
      const clause = sent.slice(clauseStart, clauseEnd);

      const target = refM[1]
        ? tables.find((t) => t.label === refM[1])
        : tables.find((t) => t.index === Number.parseInt(refM[2], 10));
      if (!target) continue;

      const cellValues = new Set<string>();
      const cellNums: { raw: string; num: number }[] = [];
      for (const r of target.rows) {
        for (const c of r.slice(1)) {
          const cleaned = c.replace(/[*,()$\s]/g, '').replace(/\\%/g, '%');
          if (!cleaned) continue;
          cellValues.add(cleaned);
          cellValues.add(cleaned.replace(/%$/, ''));
          const num = Number.parseFloat(cleaned.replace(/%$/, ''));
          if (Number.isFinite(num)) cellNums.push({ raw: cleaned, num });
        }
      }

      const quoted = extractNumbers(clause).filter((q) => {
        const bare = q.replace(/%$/, '');
        if (/^\d+$/.test(bare) && Number.parseInt(bare, 10) <= 10) return false;
        return bare.includes('.') || q.endsWith('%');
      });

      for (const q of quoted) {
        const bare = q.replace(/%$/, '');
        const matched = cellValues.has(q) || cellValues.has(bare);
        let closestCell: string | undefined;
        if (!matched && cellNums.length > 0) {
          const qn = Number.parseFloat(bare);
          let bestDist = Number.POSITIVE_INFINITY;
          for (const cn of cellNums) {
            const d = Math.abs(cn.num - qn);
            if (d < bestDist) {
              bestDist = d;
              closestCell = cn.raw;
            }
          }
          if (bestDist <= 5) {
            issues.push({
              ruleId: 'TAB-DRIFT-001',
              category: 'drift',
              severity: 'fail',
              tableId: target.id,
              location: 'Prose Reference',
              message: `Prose quotes "${q}" referencing ${target.id}, but the table shows "${closestCell}" (possible copy-paste drift).`,
              expected: closestCell,
            });
          }
        }
        driftChecks.push({
          tableId: target.id,
          quotedValue: q,
          proseContext: clause.slice(0, 140),
          matchedInTable: matched,
          closestCell,
        });
      }
    }
  }

  return { driftChecks, issues };
}

export function runTableProofAudit(manuscript: string, sumTolerance = 0.15): TableProofReport {
  const tables = parseAllTables(manuscript);
  const issues: TableIssue[] = [];
  let starChecked = 0;
  let grimChecked = 0;

  for (const t of tables) {
    const s = auditTableStarsAndPValues(t);
    issues.push(...s.issues);
    starChecked += s.checked;

    const a = auditTableArithmeticAndGrim(t, sumTolerance);
    issues.push(...a.issues);
    grimChecked += a.grimChecked;
  }

  const d = auditProseToTableDrift(manuscript, tables);
  issues.push(...d.issues);

  const failCount = issues.filter((i) => i.severity === 'fail').length;
  const warnCount = issues.filter((i) => i.severity === 'warn').length;
  const score = Math.max(0, 100 - failCount * 18 - warnCount * 8);
  const verdict = failCount > 0 ? 'FAIL' : warnCount > 0 ? 'WARN' : 'PASS';

  return {
    tables,
    issues,
    driftChecks: d.driftChecks,
    starChecked,
    grimChecked,
    failCount,
    warnCount,
    score,
    verdict,
  };
}
