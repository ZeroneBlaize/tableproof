import { describe, expect, it } from 'vitest';
import { checkGrimFeasible } from '../arithmeticGrimAudit';
import { runTableProofAudit } from '../proseDriftAudit';
import { CLEAN_MANUSCRIPT, FLAWED_MANUSCRIPT } from '../sampleManuscript';
import { erfc, expectedStars, parseStarLegend, twoTailedPFromZ } from '../starMathAudit';
import { parseLatexTables, parseMarkdownTables } from '../tableParser';

describe('tableproof core', () => {
  it('computes accurate normal tail p-values via erfc', () => {
    expect(erfc(0)).toBeCloseTo(1, 5);
    expect(twoTailedPFromZ(1.96)).toBeCloseTo(0.05, 3);
    expect(twoTailedPFromZ(2.576)).toBeCloseTo(0.01, 3);
  });

  it('parses custom star legends and maps p thresholds', () => {
    const leg = parseStarLegend('Notes: * p<0.05, ** p<0.01, *** p<0.001');
    expect(expectedStars(0.03, leg)).toBe('*');
    expect(expectedStars(0.005, leg)).toBe('**');
    expect(expectedStars(0.0005, leg)).toBe('***');
  });

  it('parses LaTeX and Markdown tables cleanly', () => {
    const lt = parseLatexTables(FLAWED_MANUSCRIPT);
    const mt = parseMarkdownTables(FLAWED_MANUSCRIPT);
    expect(lt).toHaveLength(1);
    expect(lt[0].label).toBe('tab:reg');
    expect(mt).toHaveLength(1);
    expect(mt[0].headers).toContain('Share (%)');
  });

  it('flags coef/(SE) significance star mismatches', () => {
    const rep = runTableProofAudit(FLAWED_MANUSCRIPT);
    expect(rep.issues.some((i) => i.ruleId === 'TAB-STAR-001' && i.expected === '2.41*')).toBe(true);
  });

  it('flags broken Total row percentage sums', () => {
    const rep = runTableProofAudit(FLAWED_MANUSCRIPT);
    expect(rep.issues.some((i) => i.ruleId === 'TAB-SUM-001')).toBe(true);
  });

  it('detects GRIM mathematical impossibility accurately', () => {
    expect(checkGrimFeasible(3.45, 10, 2)).toBe(false); // 34/10=3.40, 35/10=3.50
    expect(checkGrimFeasible(3.4, 10, 2)).toBe(true);
    const rep = runTableProofAudit(FLAWED_MANUSCRIPT);
    expect(rep.issues.some((i) => i.ruleId === 'TAB-GRIM-001')).toBe(true);
  });

  it('flags mixed decimal places inside a numeric column', () => {
    const rep = runTableProofAudit(FLAWED_MANUSCRIPT);
    expect(rep.issues.some((i) => i.ruleId === 'TAB-DEC-001')).toBe(true);
  });

  it('detects Table-vs-Prose copy-paste numerical drift', () => {
    const rep = runTableProofAudit(FLAWED_MANUSCRIPT);
    expect(rep.issues.some((i) => i.ruleId === 'TAB-DRIFT-001' && i.message.includes('43.2%'))).toBe(true);
  });

  it('passes the clean verified manuscript with 100/100', () => {
    const rep = runTableProofAudit(CLEAN_MANUSCRIPT);
    expect(rep.verdict).toBe('PASS');
    expect(rep.score).toBe(100);
    expect(rep.issues).toHaveLength(0);
  });

  it('flags invalid p-values outside [0, 1]', () => {
    const md = '| Test | p-value |\n| :--- | :--- |\n| A | 1.42 |\n';
    const rep = runTableProofAudit(md);
    expect(rep.issues.some((i) => i.ruleId === 'TAB-PVAL-001')).toBe(true);
  });
});
