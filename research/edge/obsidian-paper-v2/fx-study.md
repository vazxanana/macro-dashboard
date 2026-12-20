# FX candidates alongside Obsidian V3

Use ledger.mjs --fx-study with the overall study inputs, the daily history checkout at 11f582d48f285e1daf8c37fce28fd0f4e4a75df7 under history/ and the sibling usdcad-auto6-exec orders.json. Research only. No further strategy was added to the live portfolio.

## USD/CAD

The subsequent shared-slot review in slot-study.md found negative 2021–24 holdout returns for both rules. Keep both out of V3. The existing [broker tick study](../usdcad-auto6-exec/RESULT.md) reports +0.237R per resolved C2 order (332 of 334) and +0.173R for C1 (629 of 640) after commission and assumed financing. These rules were selected using the same years. C2 fades an M15 structure change with a 200-bar average and elevated ATR, a 1.5 ATR stop, 2R target and 48-bar time limit.

The new test checks the slot at USD/CAD entry, giving existing positions priority and respecting annual resets. Results below use the archived midpoint model from January 2025 through November 21, 2026. Double cost subtracts another 0.00007 divided by each stop distance. The final quarter is partial.

| Rule and gate | Orders | Mean R | Double-cost mean R | Positive quarters at double cost |
|---|---:|---:|---:|---:|
| C1 alone | 640 | 0.204 | 0.139 | 8/8 |
| C2 alone | 334 | 0.261 | 0.183 | 6/8 |
| C1 with deployed V3 free | 484 | 0.192 | 0.128 | 7/8 |
| C2 with deployed V3 free | 243 | 0.279 | 0.201 | 7/8 |
| C1 with 16/70 free | 503 | 0.204 | 0.140 | 7/8 |
| C2 with 16/70 free | 256 | 0.289 | 0.211 | 8/8 |

C1 and C2 share 198 entry timestamps, 154 while 16/70 was free. C2 when 16/70 was free averaged 0.308R in 2025 and 0.267R in 2026. The archive gives maximum deadlines rather than actual stop and target exit times. These are conditional averages. A USD/CAD admission could displace the next gold or Nasdaq trade. A combined portfolio estimate needs exact entry and exit events, including unresolved orders and financing.

## FX as a filter

Across 13 currency pairs, four daily rules, two markets and both signal signs, zero of 208 exclusions raised ordinary and stressed net without increasing either closed drawdown across all three timings. The delay shifts only the 16/70 and range inputs by 0, 5 or 10 minutes. FX uses the last completed daily bar with a one-hour buffer and up to three additional days for holidays. The AUD/JPY streak exclusion lifted ordinary net from 534.42R to 538.95R but increased drawdown from 14.19R to 16.44R and double-cost drawdown from 15.09R to 20.26R. Retain 16/70 as the balanced comparison.

## Separate daily screen

For each pair, test a reversal from the outside fifth of the range, a three-close streak fade, a single-sided sweep and reclaim, and continuation beyond the previous range. Use weekend-folded UTC bars and the next consecutive day's open to close. Model two pips round trip and stress four. This assumes immediate execution across the daily boundary. No intraday stop or broker tick validation. Returns are basis points per trade, separate from V3 risk units.

Only three of 52 tests were positive in both 2021–24 and January 2025 through 18 December 2026 and positive overall at double cost. EUR/AUD range reversal averaged 2.19 bp but lost 5.42 bp per trade in 2026. USD/JPY streak fade averaged 2.16 bp but lost 4.39 bp in 2026. CAD/JPY sweep averaged 2.02 bp and retained just 0.08 bp under stress. No independent holdout remains.
