# The auto-researcher's 82 leads on 2021-2024: 1 of 82 survives (2 Dec 2026)

Pre-registered (PREREGISTRATION.md and `leads.json` committed alone first). `node --use-env-proxy holdout.mjs <cache dir>`; every
figure is in result.json. OANDA mid candles 2020-2024 (NAS100 M1: 1,745,966 candles; M5 about 355,000-373,000 a market); the
engine's own `simulate4`; R a trade after costs; t of calendar-month sums; Holm over 82.

## Verdict
**1 of 82 survives, 2 held up, 79 did not repeat.** 17 of 82 are above zero after costs at all; the median lead made -0.033R a trade.

| Lead | Rule | Trades | R after costs | Before costs | Month t | 2021 / 22 / 23 / 24 | Twice the costs |
|---|---|---|---|---|---|---|---|
| A23 **survives** | USD/CHF M5: fade a 3-a-side CHoCH, 21-23 UTC, stop 2 ATR, 2R, 24 candles | 767 | +0.165 | +0.377 | 3.67 (Holm 0.008) | +0.24 / +0.07 / +0.31 / +0.03 | **-0.020** |
| A77 held up | NAS100 M5: return to an engulf zone (96), Tue-Thu, against the trend, quiet ATR, stop 3 ATR, no target, 96 candles | 1,558 | +0.090 | +0.108 | 1.51 | +0.11 / +0.23 / -0.03 / +0.05 | +0.072 |
| A68 held up | NAS100 M5: engulf with the trend, 02-03 UTC, stop 3 ATR, 3R, 96 candles | 655 | +0.070 | +0.090 | 1.26 | +0.15 / +0.01 / +0.13 / -0.01 | +0.049 |

By market and timeframe (leads above zero after costs / leads, median R): NAS100 M1 5 / 48, -0.076; NAS100 M5 10 / 22, -0.003;
NAS100 M15 1 / 6, -0.020; NAS100 M30 0 / 1; gold M5 0 / 1 (-0.084), gold M30 0 / 1 (-0.040); USD/JPY H1 0 / 1 (-0.009);
USD/CAD M15 0 / 1 (-0.143); USD/CHF M5 1 / 1.

## What it means
- **The leads are mostly 2025-26, not rules.** 79 of 82 found on 2025 to now do nothing, or lose, on the four years before. The
  48 one-minute Nasdaq leads are the worst group: 43 of 48 lose after the spread.
- **The one survivor depends on its cost.** A23 trades USD/CHF in the 21-23 UTC rollover hours with a stop of a few pips: the
  assumed cost takes 0.21R of its 0.38R, and at twice that cost it is negative. Mid candles hide the rollover spread (the two
  earlier USD/CHF evening leads fell to zero at the broker's own ticks, `usdchf-blk-exec`, `usdchf-fade-exec`). It is a candidate
  for a broker's-ticks check only, with a low prior.
- **The two "held up" Nasdaq rules are a shortlist, not a pass** (month t 1.3-1.5, one flat or losing year each). Both use a wide
  3 ATR stop, so the cost barely moves them.
- Not an edge, any of them. Nothing live changed. No variant of these 82 is tested on 2021-2024 again.
