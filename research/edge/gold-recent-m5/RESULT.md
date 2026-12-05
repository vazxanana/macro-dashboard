# Gold, 2024 to today, M5: no structure rule passes discovery

Pre-registered (PREREGISTRATION.md, committed alone first). `gold-robust-search`'s grid on M5 only (4,968 rules: 23 structure
triggers, with or without a standing M15 engulf zone, with or without the 200 average, market or limit entry, three stops, 1-3R,
three entry-hour windows), chosen on 2024-01 to 2025-06 on cleaned OANDA mid candles, $0.30 a trade plus a buy's financing.
`node search.mjs discover <cache> <0-3>`, `node search.mjs pick` (the confirmation stage was never run).

**Verdict: FAIL, the search stops: 0 of 4,968 rules met the discovery bar** (at least 100 trades, net R > 0, month t >= 2.5, sells not losing on
at least 20). 4 side-flipped placebo twins passed it.

- Rules with any positive net R in discovery: 275 of 4,968; their side-flipped twins: 436. On M5 the cost ($0.30) is a large share of
  a small stop, and the grid as a whole loses: the M5 engulf at the next open, all day, stop 1.5 ATR, 1R lost -0.137R a trade on
  8,257 trades.
- Nothing to confirm, so no month of 2025-07 onwards was read.

## What it means
Mechanical structure entries on gold M5 do not pay after the cost on 2024-2025. The owner's M5 reading (a QM inside a higher
timeframe's zone, the CMP there) is discretionary and is not what this grid tests. Nothing live changed.
