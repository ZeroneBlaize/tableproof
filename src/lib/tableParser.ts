import type { ParsedTable } from '../types';

function cleanTexCell(raw: string): string {
  return raw
    .replace(/\\textbf\{([^}]*)\}/g, '$1')
    .replace(/\\textit\{([^}]*)\}/g, '$1')
    .replace(/\\emph\{([^}]*)\}/g, '$1')
    .replace(/\\multicolumn\{\d+\}\{[^}]*\}\{([^}]*)\}/g, '$1')
    .replace(/\\ensuremath\{([^}]*)\}/g, '$1')
    .replace(/\^\{\s*(\*{1,3})\s*\}/g, '$1')
    .replace(/\^(\*{1,3})/g, '$1')
    .replace(/\$/g, '')
    .replace(/\\%/g, '%')
    .replace(/\\_/g, '_')
    .replace(/\\&/g, '&')
    .replace(/~/g, ' ')
    .replace(/\\(?:midrule|toprule|bottomrule|hline|cline\{[^}]*\}|addlinespace)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseLatexTables(text: string): ParsedTable[] {
  const tables: ParsedTable[] = [];
  const blockRe = /\\begin\{table\*?\}([\s\S]*?)\\end\{table\*?\}/g;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = blockRe.exec(text)) !== null) {
    idx += 1;
    const body = m[1];
    const capM = body.match(/\\caption\{([\s\S]*?)\}/);
    const lblM = body.match(/\\label\{([^}]+)\}/);
    const notesM = body.match(/\\begin\{tablenotes\}([\s\S]*?)\\end\{tablenotes\}/);
    const tabM = body.match(/\\begin\{(?:tabular|tabularx|longtable)\}(?:\{[^}]*\})?(?:\{[^}]*\})?([\s\S]*?)\\end\{(?:tabular|tabularx|longtable)\}/);
    if (!tabM) continue;

    const rawLines = tabM[1]
      .split(/\\\\/)
      .map((l) => l.trim())
      .filter((l) => l && !/^\\(?:toprule|midrule|bottomrule|hline|centering|small|footnotesize|endhead)/.test(l.replace(/\s+/g, ' ')) || l.includes('&'));

    const grid: string[][] = [];
    for (const rl of rawLines) {
      if (!rl.includes('&')) continue;
      const cells = rl.split(/(?<!\\)&/).map(cleanTexCell);
      if (cells.some(Boolean)) grid.push(cells);
    }
    if (grid.length < 2) continue;

    tables.push({
      id: `Table ${idx}`,
      index: idx,
      label: lblM ? lblM[1].trim() : `tab:${idx}`,
      caption: capM ? cleanTexCell(capM[1]) : `Table ${idx}`,
      headers: grid[0],
      rows: grid.slice(1),
      notes: notesM ? cleanTexCell(notesM[1]) : '',
      format: 'latex',
    });
  }
  return tables;
}

export function parseMarkdownTables(text: string): ParsedTable[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const tables: ParsedTable[] = [];
  let i = 0;
  let idx = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      idx += 1;
      const prevLine = i > 0 ? lines[i - 1].trim() : '';
      const headers = line
        .slice(1, -1)
        .split('|')
        .map((c) => c.replace(/\*\*|\*|`/g, '').trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const r = lines[i]
          .trim()
          .slice(1, -1)
          .split('|')
          .map((c) => c.replace(/\*\*|\*|`/g, '').trim());
        rows.push(r);
        i += 1;
      }
      const noteLine = i < lines.length && /^(?:note|notes|\*p)/i.test(lines[i].trim()) ? lines[i].trim() : '';
      tables.push({
        id: `Table ${idx}`,
        index: idx,
        label: `tab:${idx}`,
        caption: prevLine.replace(/^#+\s*|\*\*/g, '') || `Table ${idx}`,
        headers,
        rows,
        notes: noteLine,
        format: 'markdown',
      });
    } else {
      i += 1;
    }
  }
  return tables;
}

export function parseAllTables(text: string): ParsedTable[] {
  const latex = parseLatexTables(text);
  const md = parseMarkdownTables(text);
  return [...latex, ...md].map((t, i) => ({ ...t, id: `Table ${i + 1}`, index: i + 1 }));
}
