# Nasdaq 100, 2024 to today: no structure rule holds on its unseen months

Pre-registered (PREREGISTRATION.md, committed alone first; the five finalists were committed before the confirmation run).
`gold-robust-search`'s grid of 19,872 structure rules on the NAS100 CFD (M15, M30, H1, H4), chosen on 2024-01 to 2025-06 (D),
tested on 2025-07 to 2026-11-23 (C, the cache's last candle), cleaned OANDA mid candles, a round trip of 2.7e-5 of the price plus a
buy's financing (0.62 a night). `node search.mjs discover <cache> <0-3>`, `node search.mjs pick`, `node search.mjs confirm <cache>`.

**Verdict: FAIL, none of the 5 finalists holds on its unseen months.** 27 rules met the discovery bar; 31 side-flipped placebo twins did too.

| Finalist | D n | D net R | D month t | C n | C net R | C month t | C buys | C sells | 2020-23 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| H1 50-candle breakout, with the 200 average, stop 1.5 ATR, 3R | 222 | +0.344 | 3.86 | 211 | +0.074 | 1.21 | -0.065 | +0.265 | +0.079 |
| M15 engulf, next open, stop 3 ATR, 2R | 670 | +0.133 | 3.86 | 662 | -0.062 | -1.25 | -0.087 | -0.034 | -0.016 |
| H4 3-a-side break, with the 200 average, stop 1.5 ATR, 1R | 106 | +0.308 | 3.71 | 111 | +0.020 | 0.16 | -0.025 | +0.085 | +0.007 |
| M15 engulf retest (12 candles), stop 1.5 ATR, 2R | 1,095 | +0.123 | 3.52 | 1,117 | -0.018 | -0.40 | -0.022 | -0.012 | -0.045 |
| H1 2-a-side break, with the 200 average, London, stop 3 ATR, 2R | 102 | +0.304 | 2.86 | 87 | -0.192 | -1.48 | -0.180 | -0.209 | -0.090 |

- T1 (C net R > 0, month t >= 2, Holm p < 0.05) fails for all five; the best, the H1 50-candle breakout, keeps +0.074R a trade at
  month t 1.21, its buys lose and its sells carry it.
- Placebo twins passed discovery as often as the real rules (31 against 27): on 2024-H1 2025 the bar is met by chance.

## What it means
No mechanical structure rule found on the Nasdaq's 2024-H1 2025 carries into its later months. Nothing live changed; the NQ2 desk
and the live Nasdaq jobs are untouched.
