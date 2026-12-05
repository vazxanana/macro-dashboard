# The M30 BOS pullback in London: its neighbours hold too, on gold's recent months

Pre-registered (PREREGISTRATION.md, committed alone first). The rule with each setting moved one step either way (486 rules: swing
2 or 3, limit 0.25 / 0.5 / 0.75 ATR back, alive 3 / 6 / 12 candles, stop 2 / 3 / 4 ATR, 1.5 / 2 / 3R, signal hours 06-11 / 07-12 /
08-13 UTC), on cleaned OANDA mid gold, $0.30 a trade plus a buy's financing. `node study.mjs <cache> <extra file>`.

**Verdict: PASS: 86 % of the 486 neighbours make money on 2025-07 to 2026-12-04, median +0.119R a trade; 7 % of their
side-flipped twins do.**

| Period | Neighbours with net R > 0 | Median net R | Flipped twins with net R > 0 | Their median |
|---|---:|---:|---:|---:|
| C 2025-07 to 2026-12-04 (none chosen here) | 86 % | +0.119 | 7 % | -0.116 |
| D 2024-01 to 2025-06 (the rule's choice months) | 88 % | +0.139 | 1 % | -0.187 |
| 2020-2023 | 24 % | -0.046 | 3 % | -0.085 |

- T1 (>= 75 % positive on C) passes, T2 (median >= +0.10R) passes, T3 (flips <= 50 %) passes.
- Only 5 % of neighbours reach month t 2 on their own (a median of 97 trades each): the neighbourhood is consistent, each rule is
  small.
- By setting (median C net R, share positive): London hours carry it: 07-12 +0.164 (100 %), 08-13 +0.158 (99 %), 06-11 +0.021
  (60 %). Swing 2 +0.161 (94 %) over swing 3 +0.090 (79 %); stop 2 ATR +0.149 (97 %) over 4 ATR +0.090 (79 %). The limit depth, its
  life and the target matter little.

## What it means
The rule is not a lone lucky point: the idea (a break of the last small swing with the structure, a limit on the pullback, London
morning) works across its settings on gold since 2024. It still lost on 2020-2023, and `bos-london-markets` finds it does not work
on ten other markets. So: a gold, recent-years behaviour, consistent inside that. The forward record decides. Nothing live changed.
