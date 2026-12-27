#!/usr/bin/env node
import fs from 'node:fs';

function erfc(x) {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const p = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const v = p * Math.exp(-z * z);
  return x >= 0 ? v : 2 - v;
}
function expStars(p) { return p < 0.01 ? '***' : p < 0.05 ? '**' : p < 0.1 ? '*' : ''; }

const args = process.argv.slice(2);
if (!args[0] || args[0] === '--help' || args[0] === '-h') {
  console.log('Usage: tableproof check <file.tex|md> [--format text|json] [--fail-on fail|warn|none]');
  process.exit(0);
}
const text = fs.readFileSync(args[1], 'utf8');
const issues = [];
const blockRe = /\\begin\{table\*?\}([\s\S]*?)\\end\{table\*?\}/g;
let m;
let idx = 0;
while ((m = blockRe.exec(text)) !== null) {
  idx += 1;
  const rows = m[1].split(/\\\\/).filter((l) => l.includes('&')).map((l) => l.split('&').map((c) => c.replace(/\\textbf\{([^}]*)\}|\$|\\(?:midrule|toprule|bottomrule|hline)/g, '$1').trim()));
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 1; c < Math.min(rows[r].length, rows[r + 1].length); c++) {
      const cm = (rows[r][c] || '').match(/^([+-]?\d+(?:\.\d+)?)(\*{0,3})$/);
      const sm = (rows[r + 1][c] || '').match(/^\(\s*(\d+(?:\.\d+)?)\s*\)$/);
      if (cm && sm && Number(sm[1]) > 0) {
        const p = erfc(Math.abs(Number(cm[1]) / Number(sm[1])) / Math.SQRT2);
        const es = expStars(p);
        if (cm[2] !== es) issues.push({ ruleId: 'TAB-STAR-001', severity: 'fail', table: `Table ${idx}`, cell: cm[0], expected: `${cm[1]}${es}`, p: Number(p.toFixed(4)) });
      }
    }
  }
}
const fmtIdx = args.indexOf('--format');
const fmt = fmtIdx !== -1 ? args[fmtIdx + 1] : 'text';
if (fmt === 'json') console.log(JSON.stringify({ verdict: issues.length ? 'FAIL' : 'PASS', tables_latex: idx, issues }, null, 2));
else {
  console.log(`[${issues.length ? 'FAIL' : 'PASS'}] ${idx} LaTeX table(s), ${issues.length} issue(s)`);
  for (const i of issues) console.log(`  - ${i.ruleId} ${i.table}: "${i.cell}" expected "${i.expected}" (p=${i.p})`);
}
const failIdx = args.indexOf('--fail-on');
const failOn = failIdx !== -1 ? args[failIdx + 1] : 'fail';
if (failOn === 'fail' && issues.some((i) => i.severity === 'fail')) process.exit(1);
