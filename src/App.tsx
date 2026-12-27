import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  GitCompareArrows,
  Moon,
  Sun,
  Terminal,
  Upload,
} from 'lucide-react';
import { runTableProofAudit } from './lib/proseDriftAudit';
import { CLEAN_MANUSCRIPT, FLAWED_MANUSCRIPT } from './lib/sampleManuscript';

type Tab = 'audit' | 'drift' | 'export';
const THEME_KEY = 'tableproof_theme_v1';

function downloadText(text: string, name: string, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [tab, setTab] = useState<Tab>('audit');
  const [text, setText] = useState(FLAWED_MANUSCRIPT);
  const [tolerance, setTolerance] = useState(0.15);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const report = useMemo(() => runTableProofAudit(text, tolerance), [text, tolerance]);
  const jsonOut = useMemo(() => JSON.stringify(report, null, 2), [report]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(jsonOut);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">TP</div>
          <div>
            <div className="brand-name">TableProof</div>
            <div className="brand-sub">Table Arithmetic, Stars &amp; Prose Drift</div>
          </div>
        </div>
        <nav className="main-nav" aria-label="Primary navigation">
          <button type="button" className={tab === 'audit' ? 'active' : ''} onClick={() => setTab('audit')}>
            <FileSpreadsheet size={14} /> Table &amp; Star Audit
            {report.issues.length > 0 && <span className="nav-badge">{report.issues.length}</span>}
          </button>
          <button type="button" className={tab === 'drift' ? 'active' : ''} onClick={() => setTab('drift')}>
            <GitCompareArrows size={14} /> Prose vs Table ({report.driftChecks.length})
          </button>
          <button type="button" className={tab === 'export' ? 'active' : ''} onClick={() => setTab('export')}>
            <Terminal size={14} /> Export &amp; CLI
          </button>
        </nav>
        <div className="topbar-actions">
          <button type="button" className="btn small hide-xs" onClick={() => setText((t) => (t === CLEAN_MANUSCRIPT ? FLAWED_MANUSCRIPT : CLEAN_MANUSCRIPT))}>
            <CheckCircle2 size={13} /> {text === CLEAN_MANUSCRIPT ? 'Flawed Demo' : 'Clean Demo'}
          </button>
          <input ref={fileRef} type="file" hidden accept=".tex,.md,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} />
          <button type="button" className="btn small primary" onClick={() => fileRef.current?.click()}>
            <Upload size={13} /> <span className="hide-xs">Load .tex/.md</span>
          </button>
          <button type="button" className="icon-btn" aria-label="Toggle light and dark theme" onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </header>

      <main className="main-content">
        <section className="kpi-row">
          <div className="kpi-card">
            <div className="kpi-label">Consistency Verdict</div>
            <div className={`kpi-value ${report.verdict.toLowerCase()}`}>{report.verdict} · {report.score}/100</div>
            <div className="kpi-note">{report.failCount} fail · {report.warnCount} warn</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Tables Parsed</div>
            <div className="kpi-value">{report.tables.length}</div>
            <div className="kpi-note">LaTeX tabular &amp; Markdown pipe</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Star Cells Checked</div>
            <div className="kpi-value">{report.starChecked}</div>
            <div className="kpi-note">Two-tailed z = |coef / SE|</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">GRIM Checks</div>
            <div className="kpi-value">{report.grimChecked}</div>
            <div className="kpi-note">Integer-scale mean feasibility</div>
          </div>
        </section>

        {tab === 'audit' && (
          <div className="grid-side">
            <section className="card">
              <div className="card-head">
                <h2 className="card-title">Manuscript Source (.tex / .md)</h2>
                <label className="row-actions muted">
                  Sum tolerance
                  <input type="number" step="0.05" min="0" max="2" className="input" style={{ width: '74px' }} value={tolerance} onChange={(e) => setTolerance(Number.parseFloat(e.target.value) || 0.15)} />
                </label>
              </div>
              <textarea className="textarea" style={{ minHeight: '300px' }} value={text} onChange={(e) => setText(e.target.value)} aria-label="Manuscript source text" />
            </section>

            <section className="card">
              <div className="card-head">
                <h2 className="card-title"><AlertTriangle size={15} /> Detected Findings ({report.issues.length})</h2>
              </div>
              {report.issues.length === 0 ? (
                <div className="issue-item pass">
                  <div className="issue-head">All stars, sums, GRIM checks, decimals &amp; prose quotes verified.</div>
                </div>
              ) : (
                <div className="issue-list">
                  {report.issues.map((iss, idx) => (
                    <div key={idx} className={`issue-item ${iss.severity}`}>
                      <div className="issue-head">
                        <span><span className={`pill ${iss.severity}`}>{iss.ruleId}</span> {iss.tableId}</span>
                        <span className="muted">{iss.location}</span>
                      </div>
                      <div className="issue-body">{iss.message}</div>
                      {iss.expected && <div className="muted" style={{ marginTop: '3px' }}><strong>Expected:</strong> <code>{iss.expected}</code></div>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'drift' && (
          <section className="card">
            <div className="card-head">
              <h2 className="card-title">Prose → Table Number Cross-Check ({report.driftChecks.length})</h2>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Table</th>
                    <th>Quoted in Prose</th>
                    <th>Status</th>
                    <th>Closest Table Cell</th>
                    <th>Prose Snippet</th>
                  </tr>
                </thead>
                <tbody>
                  {report.driftChecks.map((dc, idx) => (
                    <tr key={idx}>
                      <td><strong>{dc.tableId}</strong></td>
                      <td className="mono">{dc.quotedValue}</td>
                      <td><span className={`pill ${dc.matchedInTable ? 'pass' : 'fail'}`}>{dc.matchedInTable ? 'MATCH' : 'DRIFT'}</span></td>
                      <td className="mono">{dc.closestCell || '—'}</td>
                      <td className="muted">{dc.proseContext}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'export' && (
          <div className="grid-side">
            <section className="card">
              <div className="card-head">
                <h2 className="card-title">Audit Report JSON</h2>
                <div className="row-actions">
                  <button type="button" className="btn small" onClick={() => void handleCopy()}>
                    {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button type="button" className="btn small primary" onClick={() => downloadText(jsonOut, 'tableproof_report.json', 'application/json')}>
                    <Download size={13} /> Save JSON
                  </button>
                </div>
              </div>
              <pre className="code-pre" style={{ maxHeight: '360px' }}>{jsonOut}</pre>
            </section>
            <section className="card">
              <div className="card-head">
                <h2 className="card-title"><Terminal size={15} /> Node CLI Usage</h2>
              </div>
              <pre className="code-pre">{`# Audit LaTeX or Markdown tables & prose drift
node bin/tableproof.mjs check manuscript.tex

# Emit JSON and fail CI on star/sum/GRIM/drift errors
node bin/tableproof.mjs check paper.md --format json --fail-on fail`}</pre>
            </section>
          </div>
        )}
      </main>

      <footer className="footer-note">
        TableProof · 100% non-AI, deterministic math, browser-local &amp; offline-capable.
      </footer>
    </div>
  );
}

export default App;
