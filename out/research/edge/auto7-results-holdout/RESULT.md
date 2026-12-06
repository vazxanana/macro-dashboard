# The auto-researcher's auto-7 results on 2021-2024: FAIL, 0 of 35 survive (6 Dec 2026)

Pre-registered (PREREGISTRATION.md and `leads.json` committed alone first, commit cc2f810551). `node --use-env-proxy holdout.mjs
<cache dir>`; every figure is in result.json. OANDA mid candles 2020-2024 (M5: NAS100 352,624, gold 354,661, USD/JPY 372,956); the
engine's own `simulate7`; R a trade after costs; t of calendar-month sums; Holm over 35.

## Verdict
**0 of 35 survive, 3 held up, 32 did not repeat.** Every Holm-adjusted p is 1. The best month t on 2021-2024 is 1.52 (R21); the
same rules had a 2025-now t of 4.3 to 5.3 in the search.

| Group | Rules | Above zero after costs | Best after costs (R a trade) | Month t range | Found t (2025-now) |
|---|---|---|---|---|---|
| NAS100 M5 / M30 (R01-R24) | 24 | 19 | +0.042 (R24, 914 trades) | -1.35 to 1.52 | 4.27 to 5.25 |
| USD/JPY M5 (R25) | 1 | 0 | -0.111 (897 trades) | -2.72 | 4.26 |
| Gold M5 / M15 (G01-G10) | 10 | 1 | +0.004 (G09, 701 trades) | -1.82 to 0.04 | 3.26 to 3.88 |

**Held up** (second tier, never a pass): R20 and R23 (NAS100 M5 buys at the QM, against the 200 MA, 2R; +0.034 and +0.031R a
trade, 2022 the one losing year) and R24 (NAS100 M30 both sides, 2R; +0.042R, 2023 the losing year). Each makes 3-4 hundredths of
an R a trade on mid candles: a few points of slippage at the broker would take it.

## What it says
- **The Nasdaq results were the market.** 23 of 25 of the auto-7 top list are NAS100 M5 rules found on a rising 2025; on 2021-2024
  the long-only ones average about +0.01R a trade, with 2022 (the bear year) near zero or below in most of them.
- **Gold's are eaten by costs.** Before costs the ten gold rules make +0.03 to +0.14R a trade; the $0.30 round trip on M5 stops
  turns nine of them negative (twice the costs: all ten negative).
- **auto-7 is finished.** Its 20,144 groups are all looked at (no new check look for one to three days on any worker), and its best
  results do not repeat on the four years before. Its workers keep running and add tries but no checks.

Nothing live changes. No variant of these rules is tested on 2021-2024.
