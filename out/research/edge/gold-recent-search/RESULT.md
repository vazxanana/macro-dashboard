# Gold, 2024 to today: one structure rule holds on its unseen months — the M30 BOS pullback in London hours

Pre-registered (PREREGISTRATION.md, committed alone first; the four finalists were committed before the confirmation run).
`gold-robust-search`'s grid of 19,872 structure rules, chosen on 2024-01 to 2025-06 (D), tested on 2025-07 to 2026-12-04 (C), on
cleaned OANDA mid M5 gold, $0.30 a trade plus a buy's financing, every trade with a stop.
`node search.mjs discover <cache> <0-3>`, `node search.mjs pick`, `node search.mjs confirm <cache> <extra file>`.

**Verdict: PASS for 1 of 4 finalists: the M30 BOS pullback in London holds on its unseen months.**

**The rule (M30, both sides):** an M30 close beyond the last 2-a-side swing in the direction of the structure (a BOS); a limit 0.5
ATR(14) behind that close, alive 6 candles (3 hours); only signals whose next candle opens 07:00-11:59 UTC (London morning); stop 3
ATR, target 2R, out after 48 candles (24 hours).

| Period | Trades | Net R a trade | Win | Month t | Buys | Sells |
|---|---:|---:|---:|---:|---:|---:|
| D 2024-01 to 2025-06 (chosen here) | 133 | +0.280 | 49 % | 2.95 | +0.440 (84) | +0.005 (49) |
| C 2025-07 to 2026-12-04 (unseen) | 106 | +0.295 | 51 % | 2.48 | +0.202 (62) | +0.427 (44) |
| C at twice the cost | | +0.274 | | | | |
| 2020-2023 (context, not a test) | 332 | -0.063 | | -0.79 | | |

- T1 C +0.295R, month t 2.48, Holm p 0.026 (pass). T2 twice the cost +0.274R (pass). T3 sells +0.427R on 44 (pass).
- The other three finalists fail: M30 engulf failure (life 24) +0.071R, month t 1.29; H1 engulf in London -0.051R; M15 engulf limit
  +0.011R.

## The doubts, as found
- **Luck-level selection**: 5 rules passed the discovery bar, and 7 side-flipped placebo twins passed it too. One of four holding on
  17 unseen months, Holm p 0.026, is a real but small piece of evidence.
- **It is a recent-years rule**: on 2020-2023 it lost (-0.063R, 2023 -13.3R). It holds in the owner's window, not before it. That is
  the same shape as Obsidian's rules; the difference is that this one was chosen on 2024-H1 2025 and then held on months it never saw.
- **Small**: 106 trades in C, about 6 a month. Mid candles; a limit fill at the mid in London hours, where the spread is near its
  lowest; not yet priced at the broker's own ticks.

## What it means
A candidate, not an edge yet. Next steps, each the owner's call (rule 3): price it at the demo broker's own ticks on 2025 onwards
(pre-registered), then a forward paper record. Nothing live changed.
