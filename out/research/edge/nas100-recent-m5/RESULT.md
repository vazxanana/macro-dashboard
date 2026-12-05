# Nasdaq 100, 2024 to today, M5: the one structure rule that met the discovery bar does not hold

Pre-registered (PREREGISTRATION.md, committed alone first; the finalist was committed before the confirmation run).
`gold-recent-m5`'s grid on the NAS100 CFD's M5 (4,968 rules: 23 structure triggers, with or without a standing M15 engulf zone,
with or without the 200 average, market or limit entry, three stops, 1-3R, three entry-hour windows, out after 8 hours), chosen on
2024-01 to 2025-06 (D), tested on 2025-07 to 2026-11-23 (C, the cache's last candle), cleaned OANDA mid candles, a round trip of
2.7e-5 of the price plus a buy's financing (0.62 a night), every trade with a stop. The second search of the Nasdaq on this split
(after `nas100-recent-search`, M15-H4).
`node search.mjs discover <cache> <0-3> <parts dir>`, `node search.mjs pick <parts dir>`, `node search.mjs confirm <cache>`.

**Verdict: FAIL, the one finalist (M5 EF return) does not hold on its unseen months.** 6 rules met the discovery bar, all of
one family; 10 side-flipped placebo twins met it too.

**The finalist:** an M5 engulf failure (EF) return within 12 candles, with the 200 average, entry at the next open, stop 1.5
ATR(14), target 2R, all day.

| Period | Trades | Net R a trade | Win | Month t | Buys | Sells |
|---|---:|---:|---:|---:|---:|---:|
| D 2024-01 to 2025-06 (chosen here) | 1,449 | +0.089 | 38 % | 2.94 | +0.106 (819) | +0.068 (630) |
| C 2025-07 to 2026-11-23 (unseen) | 1,352 | +0.004 | 35 % | 0.11 | -0.006 (758) | +0.018 (594) |
| C at twice the cost | | -0.024 | | -0.56 | | |
| C, its side-flipped twin | 1,364 | -0.056 | | -1.59 | | |
| 2020-2023 (context, not a test) | 3,900 | -0.041 | | -2.10 | | |

- T1 (C net R > 0, month t >= 2, Holm p < 0.05) fails: +0.004R a trade, month t 0.11, p 0.46. T2 fails (-0.024R at twice the
  cost). T3 passes (sells +0.018R on 594), which alone is not enough.
- The other five rules that met the bar were the same EF-return family (3R, 1R, and three in London hours inside an M15 zone);
  one a family, so only one finalist.
- Discovery as a whole: 1,184 of 4,968 rules positive, 637 of their side-flipped twins. More placebo twins than real rules met
  the bar (10 against 6): on 2024-H1 2025 the bar is met by chance.
- 2020-2023 loses in every year (-31.5R, -14.2R, -62.5R, -52.2R).

## What it means
No mechanical structure entry on the Nasdaq's M5 carries from 2024-H1 2025 into its later months, the same answer as the Nasdaq's
M15-H4 and gold's M5. The owner's M5 reading (a QM inside a higher timeframe's zone, the CMP there) is discretionary and is not
what this grid tests. No variant is tried on these years after the run. Nothing live changed; the NQ2 desk and the live Nasdaq
jobs are untouched.
