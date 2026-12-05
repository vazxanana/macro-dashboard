# Gold: "price coming from an FVG normally fails" — neither reading holds

Pre-registered (PREREGISTRATION.md, committed alone first). OANDA mid M5 gold, trades 2020-07-01 to 2026-12-04, in sample 2020-07
to 2023-12, out of sample 2024-01 on. Costs 0.30 a trade plus long financing, one unit a trade.
`node research/edge/gold-fvg-fails/study.mjs <candle dir>`.

**Verdict: reading A DOES NOT HOLD (0 of 2). Reading B DOES NOT HOLD (2 of 3: B1 and B2 pass, B3 fails).**

## Reading A: a turn off an M15 FVG fails
The respect trade at the first return into an M15 FVG (buy the top of an up-gap, stop under its bottom, target the end of the push).

| | Trades | Mean R before costs | Month t | Win |
|---|---:|---:|---:|---:|
| In sample 2020-07 to 2023-12 | 8,032 | +0.002 | +0.13 | 30 % |
| Out of sample 2024-01 to 2026-12-04 | 7,066 | +0.005 | +0.18 | 29 % |
| All, after costs | 15,098 | -0.216 | -12.3 | 29 % |

Before costs the turn off a gap neither wins nor fails: it is a coin toss at its own odds (stop 70 %, target 29 %). Buys +0.026,
sells -0.021 before costs, both near zero. H1 FVGs the same way: +0.017 before costs (n 3,190), -0.101 after. It loses only through
its costs (the gaps are small, so 0.30 is a large share of the risk). So "a turn off an FVG fails" is not borne out; "a turn off an
FVG is not a trade" is.

## Reading B: a push that leaves FVGs into a fresh H1 / H4 zone, the zone holds
The zone trade at the first touch of a fresh H1 or H4 engulf zone (buy the top of a demand, stop under it, target 2R), split by how
price arrived: with at least one M15 FVG in the direction of the approach in the last 2 hours, or quietly. 13 tall zones left out.

| | Trades | Net R | Month t | Target first | 2020-23 net | 2024-26 net | Before costs |
|---|---:|---:|---:|---:|---:|---:|---:|
| FVG arrival | 4,122 | -0.023 | -0.97 | 30 % | -0.055 | +0.016 | +0.044 |
| Quiet arrival | 9,857 | -0.074 | -4.49 | 30 % | -0.100 | -0.043 | -0.000 |

- B1 Welch t 2.05 (pass). B2 FVG arrival better in both periods (pass). B3 FVG arrival alone positive: -0.023, month t -0.97 (fail).
- Better every year, 2020 to 2026 (2020 -0.001 / -0.082, 2023 -0.053 / -0.121, 2025 +0.018 / -0.039, 2026 +0.044 / -0.029).
  Paired month by month (added after the run, the trades overlap): FVG arrival better by 0.055R, t 1.96, in 42 of 78 months.
- The difference sits on H1 zones (FVG -0.033, quiet -0.095); on H4 zones there is none (FVG +0.002, quiet +0.020).
- Twice the costs: FVG arrival -0.090, quiet -0.149.

## What it means
The owner's remark has something in it, but not as a trade. A fresh H1 zone reached by a fast push that leaves gaps holds a little
better than one reached slowly, every year, about 0.05R a trade; the zone trade itself still does not pay its costs at 2R, so the
gap arrival is at most a filter, not an edge. A turn off an M15 gap is a coin toss before costs. Neither becomes a bot rule without
the owner (rule 3); no variant is tried on these years.
