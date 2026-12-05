# The M30 BOS pullback in London on ten other markets: it does not carry over

Pre-registered (PREREGISTRATION.md, committed alone first). The frozen rule (chosen on gold) on EUR/USD, GBP/USD, USD/JPY,
AUD/USD, NZD/USD, USD/CAD, USD/CHF, EUR/JPY, silver and the NAS100 CFD, 2024-01-01 to 2026-11-23 (the cache's end), cleaned OANDA
mid M5, each market's round-trip cost (NAS100 also a buy's financing). `node study.mjs <cache>`.

**Verdict: FAIL: 1 of 10 markets makes money; all ten together -0.036R a trade (n 2,409, month t -1.22).**

| Market | n | Net R | Month t | Buys | Sells | 2020-23 net R |
|---|---:|---:|---:|---:|---:|---:|
| EUR/USD | 241 | -0.036 | -0.44 | +0.035 | -0.101 | +0.071 |
| GBP/USD | 264 | -0.037 | -0.60 | +0.038 | -0.130 | +0.055 |
| USD/JPY | 220 | -0.006 | -0.08 | +0.053 | -0.080 | +0.032 |
| AUD/USD | 239 | -0.105 | -1.37 | -0.072 | -0.140 | -0.079 |
| NZD/USD | 232 | -0.001 | -0.01 | +0.047 | -0.042 | -0.027 |
| USD/CAD | 271 | +0.075 | 0.91 | +0.209 | -0.072 | -0.111 |
| USD/CHF | 235 | -0.018 | -0.19 | -0.100 | +0.070 | +0.072 |
| EUR/JPY | 220 | -0.094 | -1.05 | -0.028 | -0.194 | +0.046 |
| Silver | 226 | -0.059 | -0.62 | -0.157 | +0.065 | -0.050 |
| NAS100 | 261 | -0.094 | -1.05 | -0.191 | +0.038 | +0.036 |

- T1 (pooled net R > 0, month t >= 2) fails; T2 (>= 6 of 10 positive) fails (1). Side-flipped twins pooled: -0.014R.
- 2020-2023 pooled: +0.006R (n 3,499, month t 0.22): about zero, as everywhere.

## What it means
The idea is not a general market behaviour: on gold since 2024 it works (and its neighbours too, `gold-bos-london-neighbours`),
elsewhere it is about zero before the cost. Either it is something of gold's recent market (its large, steady London moves) or a
gold-only chance. The forward record on gold (from 7 Dec 2026) is the test that remains. Nothing live changed.
