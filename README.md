![TableProof banner](public/og-image.png)

# TableProof

**Live App:** https://zeroneblaize.github.io/tableproof/

**100% Non-AI, Deterministic Manuscript Table Arithmetic, Significance-Star, GRIM & Prose-Drift Auditor.**

Paste or upload LaTeX (`\begin{table}`, `\begin{tabular}`, `longtable`, `booktabs`) or Markdown manuscripts to catch silent numeric bugs that survive spellcheck and peer review.

## What TableProof Checks
- **Significance-Star Math:** Parses table star legends (`* p<0.1, ** p<0.05, *** p<0.01`), computes exact two-tailed normal `p = erfc(|z| / √2)` from stacked `coef` / `(SE)` rows, and flags missing or over-starred cells plus invalid `p`-values outside `[0, 1]`.
- **Row/Column & Percentage Sums:** Verifies `Total`/`Sum` rows and `%` columns summing to `100%` within configurable rounding tolerance.
- **GRIM Mathematical Feasibility:** Checks integer-scale reported means against sample size `N` (Brown & Heathers 2017).
- **Decimal Uniformity & Table-vs-Prose Drift:** Flags mixed decimal places inside a column (`0.42` vs `0.418`) and catches prose sentences quoting `43.2%` when `Table 2` reports `42.3%`.

## Screenshots
![Desktop Table & Star Audit](docs/screenshots/desktop.png)

*Responsive layout verified at `390×844` mobile (zero horizontal page overflow) and `1280×800` desktop in Light & Dark modes.*

## Local Development & CLI
```bash
npm install
npm run verify

node bin/tableproof.mjs check manuscript.tex --format json --fail-on fail
```

## License & Security
MIT License · Zero external uploads · Contact: `zeroneblaize+github@gmail.com`.
