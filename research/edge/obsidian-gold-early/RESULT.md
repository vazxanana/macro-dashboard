# Obsidian gold on 2010-2019: the three leads FAIL, and the rules themselves lose in 9 of 10 years

Pre-registered (PREREGISTRATION.md, committed alone first). Obsidian's gold rules g1, g2, g3 on the `obsidian-holdout` harness, OANDA
mid M5 gold from the research candle cache, fills 2010-2019 (years no Obsidian rule or check had been run on), after the $0.30 cost
and financing. `node research/edge/obsidian-gold-early/study.mjs <candle cache dir>`.

**Verdict: L1, L2 and L3 all FAIL.** None of the three leads seen on 2021-2024 holds on ten new years.

| Lead | Kept: n, net R, win | Skipped: n, net R, win | Welch t | Holm p | Both halves | Skipped loses |
|---|---|---|---:|---:|:---:|:---:|
| L1 keep only after the M5 has turned | 6,875, -0.065, 38.2 % | 2,732, -0.032, 39.8 % | -1.12 | 1.00 | no | yes |
| L2 skip a chased entry candle | 8,070, -0.055, 38.8 % | 1,537, -0.056, 37.7 % | 0.00 | 1.00 | no | yes |
| L3 skip sells with no room / chased / extreme taken | 2,313, -0.050, 37.9 % | 2,388, -0.070, 37.4 % | 0.51 | 0.91 | yes | yes |

- L1 points the wrong way: trades after the M5 had turned did WORSE in both halves (2010-14 -0.057 / -0.027, 2015-19 -0.073 / -0.036).
- L2 is a wash (2010-14 kept worse, 2015-19 kept better). L3 is the right way in both halves but small (0.02R a trade, t 0.51).

## The rules themselves, 2010-2019 (reported)
| | Trades | Net R a trade | Win | Month t |
|---|---:|---:|---:|---:|
| g1 g2 g3 together | 9,607 | -0.055 | 38.6 % | -4.23 |
| g1 | 4,163 | -0.051 | 35.6 % | -2.35 |
| g2 | 2,047 | -0.028 | 39.6 % | -0.94 |
| g3 | 3,397 | -0.077 | 41.7 % | -4.92 |
| Twice the costs | 9,570 | -0.143 | 36.6 % | -10.3 |

By year: 2010 -0.113, 2011 -0.041, 2012 -0.037, 2013 +0.006, 2014 -0.057, 2015 -0.079, 2016 -0.061, 2017 -0.059, 2018 -0.070,
2019 -0.044. With 2021-2024 (-0.047R, n 3,920, from the studies above), the three rules lose in 13 of the 14 years outside the
years they were found on (2025-2026: +0.16R). Win rates near 38-42 % at a 2R target are what a coin toss pays after costs.

## What it means
No filter tried so far lifts these rules' accuracy, on 2021-2024 or on 2010-2019, and the rules show a profit only in the years
they were picked on. That fits a rule found by search on a short window (the doubt written in `gold-auto6-exec`), or a 2025-26
gold regime that may not last; it does not prove which. The forward record of the live bot is the judge from here. Nothing live
changed; whether to keep risking money on these rules is the owner's decision (rule 3).
