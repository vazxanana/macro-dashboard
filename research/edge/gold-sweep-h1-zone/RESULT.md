# A liquidity sweep into a fresh H1 zone, then the M5 CHoCH back: no edge

Pre-registered (PREREGISTRATION.md, committed alone first). A sweep of the previous chart day's or Asia's high / low (a poke
whose M15 candle and the next three close back inside), into a fresh, untouched H1 engulf zone of the other side (Z) or not (N),
then the first M5 close beyond the last M5 swing of closes the other way within 2 hours; stop 0.05 daily ATR beyond the sweep,
2R, out after 8 hours, $0.30 a trade plus a buy's financing, cleaned OANDA mid M5. `node study.mjs <cache> <extra file>`.

**Verdict: FAIL: 0 of 3 tests pass; the sweep into a fresh H1 zone loses after costs in two of three periods.**

| Cell | 2010-2019 n / net R / month t | 2020-07 to 2023 | 2024 to 2026-12-04 |
|---|---|---|---|
| Z sweep into a fresh H1 zone | 169 / -0.082 / -1.04 | 58 / +0.061 / 0.50 | 54 / -0.149 / -1.08 |
| N sweep, no fresh H1 zone | 1,183 / -0.134 / -4.30 | 425 / -0.106 / -1.56 | 327 / -0.051 / -0.91 |

- T1 (Z 2024+ > 0, t >= 2) fails; T2 (Z 2010-2019) fails; T3: Z beats N on 2010-2019 and 2020-23 but not 2024+, pooled Welch t
  0.73 (needs 2).
- The fresh H1 zone helps a little (Z loses less than N in two of three windows), the direction the owner says, but the trade
  still loses after the cost, and Z is rare (about 17 a year).
- 2024+: Z buys +0.040R (37), sells -0.559R (17): again the rising market.

## What it means
The H1 zone at a sweep is a reason, not a trade: the same as the FVG-push result (gold-fvg-fails). Nothing live changed.
