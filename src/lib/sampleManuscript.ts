export const FLAWED_MANUSCRIPT = `\\begin{table}[htbp]
\\caption{Regression Estimates of Grid Peak Reduction}
\\label{tab:reg}
\\begin{tabular}{lcc}
\\toprule
Variable & Model A & Model B \\\\
\\midrule
Treatment & 1.85** & 2.41*** \\\\
 & (0.90) & (1.35) \\\\
Temperature & 0.42 & 0.418 \\\\
 & (0.12) & (0.11) \\\\
\\bottomrule
\\end{tabular}
\\begin{tablenotes}
Notes: * p<0.1, ** p<0.05, *** p<0.01.
\\end{tablenotes}
\\end{table}

Table 2: Regional Share Breakdown and Survey Means

| Region | Share (%) | N | Mean |
| :--- | :--- | :--- | :--- |
| North | 42.3% | 10 | 3.45 |
| South | 31.4% | 12 | 4.10 |
| West | 24.1% | 15 | 2.80 |
| Total | 100.0% | 37 | 3.45 |

In our main sample, Table 2 shows that the North region accounts for 43.2% of installed wind capacity, while Table~\\ref{tab:reg} reports a treatment effect of 1.85.
`;

export const CLEAN_MANUSCRIPT = `\\begin{table}[htbp]
\\caption{Regression Estimates (Verified)}
\\label{tab:reg}
\\begin{tabular}{lcc}
\\toprule
Variable & Model A & Model B \\\\
\\midrule
Treatment & 1.85** & 2.41* \\\\
 & (0.90) & (1.35) \\\\
Temperature & 0.42*** & 0.42*** \\\\
 & (0.12) & (0.11) \\\\
\\bottomrule
\\end{tabular}
\\begin{tablenotes}
Notes: * p<0.1, ** p<0.05, *** p<0.01.
\\end{tablenotes}
\\end{table}

Table 2: Regional Share Breakdown (Verified)

| Region | Share (%) | N | Mean |
| :--- | :--- | :--- | :--- |
| North | 42.3% | 10 | 3.40 |
| South | 31.4% | 12 | 4.25 |
| West | 26.3% | 15 | 2.80 |
| Total | 100.0% | 37 | 3.48 |

In our main sample, Table 2 shows that the North region accounts for 42.3% of capacity, while Table~\\ref{tab:reg} reports a treatment effect of 1.85.
`;
