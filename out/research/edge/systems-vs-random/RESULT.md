# Do the gold and Nasdaq systems we run beat a random entry taken the same way? — PASS for four of six

Pre-registered (PREREGISTRATION.md, committed alone first, b5af8da1d7). The six lists of `systems-book-sizing` (OBS, DOM, VB, BOS on
gold; NQ2, ONQ on the Nasdaq), built by their own studies' code. For every real trade, 200 random entries (fixed seed) in the same
market, on the same side, at the open of a 5-minute candle in the same UTC month and the same UTC hour, with the same stop in H1-ATR
terms, the same target in R, the same time exit and the same costs (gold $0.30 + a buy's financing; Nasdaq 2.7e-5 of the price + 0.62 a
night for a buy; everything also at twice the cost). The real trade is re-walked with the same 5-minute walk as its random twins.
D = 2024-01 to 2025-06, C = 2025-07 to 2026-11-23 (judged), early = 2020-2023 (OBS and DOM from 2021). Run:
`TMPDIR=<scratch> node --max-old-space-size=6000 study.mjs <edge-data dir> <extra gold file>` (about 70 s).

**Verdict: PASS: on C, OBS, DOM, VB and ONQ beat matched random entries (excess +0.14R, +0.07R, +0.16R and +0.26R a trade, Holm p 0.0001, 0.03, 0.008, < 0.0001, beating 99-100 % of random lists, the same at twice the cost); BOS (+0.19R, Holm 0.13) and NQ2 (+0.10R, Holm 0.13) are no better than a random entry taken the same way on C. Caveat: OBS's and ONQ's entries were chosen on 2025-2026, and on 2020-2023 neither beats random (OBS +0.00R, ONQ -0.04R); only DOM and VB beat random in all three windows.**

Gate: every list's published net R reproduces `systems-book-sizing`'s gate on D and C exactly (n and total). No trade lacked a
random pool (0 dropped). The 5-minute re-walk matches each system's own walk to within 0.002R a trade on C, except NQ2 (its H1
walk is stricter: 0.146R published, 0.184R re-walked; under the 0.05R flag; against the published figure its C excess is +0.067R).

## The test on C (6 tests, Holm over the month-t p values)

| System | n | Real net R a trade | Random mean | Random lists' SD | **Excess** | Month t | Holm p | Excess at 2x cost | Beats share of random lists | p_draw | Answer |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| OBS (gold) | 1,490 | +0.164 | +0.029 | 0.030 | **+0.135** | 5.73 | 0.0001 | +0.136 | 100 % | 0.005 | beats drift |
| DOM (gold) | 4,297 | +0.086 | +0.014 | 0.030 | **+0.071** | 2.64 | 0.027 | +0.071 | 99.5 % | 0.010 | beats drift |
| VB (gold) | 270 | +0.208 | +0.046 | 0.060 | **+0.162** | 3.37 | 0.008 | +0.162 | 99.5 % | 0.010 | beats drift |
| BOS (gold) | 103 | +0.304 | +0.113 | 0.130 | **+0.191** | 1.61 | 0.127 | +0.189 | 92 % | 0.085 | no better than random |
| NQ2 (Nasdaq) | 319 | +0.184 | +0.079 | 0.109 | **+0.105** | 1.20 | 0.127 | +0.104 | 83.5 % | 0.169 | no better than random |
| ONQ (Nasdaq) | 1,085 | +0.296 | +0.031 | 0.052 | **+0.264** | 7.86 | < 0.0001 | +0.265 | 100 % | 0.005 | beats drift |

p_draw = (1 + random lists at or above the real) / 201; 0.005 is its floor with 200 draws.

## Every window (all trades; net R a trade; month t of the excess)

| System | Window | n | Published | Real (re-walked) | Random, same side | **Excess** | Month t | Beats share | Random, side flipped (described) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| OBS | early | 2,944 | -0.061 | -0.061 | -0.062 | +0.001 | 0.06 | 52 % | -0.066 |
| OBS | D | 1,480 | +0.034 | +0.034 | -0.020 | +0.054 | 1.66 | 97 % | -0.047 |
| OBS | C | 1,490 | +0.164 | +0.164 | +0.029 | **+0.135** | 5.73 | 100 % | -0.007 |
| DOM | early | 8,850 | -0.086 | -0.088 | -0.131 | +0.044 | 1.62 | 98 % | -0.139 |
| DOM | D | 4,617 | +0.038 | +0.031 | -0.060 | +0.091 | 3.53 | 100 % | -0.095 |
| DOM | C | 4,297 | +0.088 | +0.086 | +0.014 | **+0.071** | 2.64 | 99.5 % | -0.021 |
| VB | early | 747 | +0.063 | +0.063 | -0.003 | +0.066 | 1.57 | 95 % | -0.043 |
| VB | D | 297 | +0.164 | +0.164 | +0.028 | +0.136 | 1.84 | 98 % | -0.050 |
| VB | C | 270 | +0.208 | +0.208 | +0.046 | **+0.162** | 3.37 | 99.5 % | -0.044 |
| BOS | early | 332 | -0.063 | -0.063 | -0.024 | -0.038 | -0.50 | 29 % | -0.044 |
| BOS | D | 133 | +0.280 | +0.276 | -0.001 | +0.277 | 3.24 | 99.5 % | -0.066 |
| BOS | C | 103 | +0.304 | +0.304 | +0.113 | **+0.191** | 1.61 | 92 % | -0.015 |
| NQ2 | early | 968 | +0.362 | +0.370 | +0.147 | +0.223 | 3.55 | 100 % | -0.099 |
| NQ2 | D | 365 | +0.417 | +0.417 | +0.068 | +0.349 | 4.34 | 100 % | -0.046 |
| NQ2 | C | 319 | +0.146 | +0.184 | +0.079 | **+0.105** | 1.20 | 83.5 % | -0.067 |
| ONQ | early | 3,182 | -0.043 | -0.040 | -0.003 | -0.037 | -1.07 | 10.5 % | -0.028 |
| ONQ | D | 1,222 | +0.029 | +0.035 | -0.015 | +0.050 | 0.88 | 84.5 % | -0.040 |
| ONQ | C | 1,085 | +0.296 | +0.296 | +0.031 | **+0.264** | 7.86 | 100 % | -0.017 |

Early month t counts every month of 2020-2023 (OBS and DOM have no trades in 2020, so their early t is diluted a little).
"Side flipped" = the same random draw with the opposite side (own seed stream; described, not part of the bar).

## Buys and sells apart (excess a trade, month t; described)

| System | early buys / sells | D buys / sells | C buys / sells |
|---|---|---|---|
| OBS | +0.000 (0.00) / +0.002 (0.08) | +0.059 (1.50) / +0.048 (1.22) | +0.160 (5.32) / +0.111 (3.18) |
| DOM | +0.080 (2.22) / +0.007 (0.16) | +0.096 (2.43) / +0.085 (1.54) | +0.122 (3.79) / +0.014 (0.26) |
| VB | +0.027 (0.52) / +0.107 (1.87) | +0.160 (1.24) / +0.105 (1.52) | +0.121 (2.06) / +0.204 (3.19) |
| BOS | -0.145 (-1.70) / +0.075 (0.68) | +0.353 (3.12) / +0.147 (1.01) | +0.073 (0.47) / +0.356 (1.91) |
| NQ2 (buys only) | +0.223 (3.55) | +0.349 (4.34) | +0.105 (1.20) |
| ONQ | -0.020 (-0.49) / -0.063 (-1.06) | +0.036 (0.56) / +0.072 (0.84) | +0.249 (4.11) / +0.289 (3.20) |

## What it means

- **The random twin is strict.** It keeps the real trade's side and month, so whatever the side choice earned from that month's
  direction, the twin earns too. The flipped-side twin shows how much that is: in every system and window the same-side random entry
  did better than the flipped one (e.g. NQ2 on C +0.079 against -0.067, BOS +0.113 against -0.015). A buy-heavy list in a rising year
  is therefore compared with random buys in the same rising months; the excess is what the entry's timing and placement inside the
  month add on top of the drift and on top of picking the month's side.
- **DOM and VB beat random in every window**, including 2020-2023, which no rule was chosen on (DOM +0.04 / +0.09 / +0.07R, VB
  +0.07 / +0.14 / +0.16R). DOM's edge over random sits in its buys (C sells +0.01R, t 0.26), and its net result is thin after costs
  (+0.036R a trade at twice the cost on C): its entries are better than random, its cost margin is small.
- **OBS and ONQ beat random strongly on C, and only on C.** Their entries were chosen on 2025-2026 (`systems-book-sizing`), so C is in
  sample for them; on D the excess is +0.05R (t 1.7 and 0.9) and on 2020-2023 it is zero or negative. This is the expected footprint
  of a selection made on the window being judged; their forward record, not this test, has to show it.
- **NQ2 beat random clearly on 2020-2023 and on D (+0.22R and +0.35R, t 3.6 and 4.3), not on C** (+0.10R, t 1.2). It buys only,
  and its random twins earn +0.08 to +0.15R from the Nasdaq's drift; on C most of its result is that drift.
- **BOS** beat random on D (+0.28R, t 3.2) and not on 2020-2023 (-0.04R); on C +0.19R with t 1.6 on 103 trades: not shown.
- Twice the cost changes nothing in the excess (the twin pays the same cost in R), only the levels.
- Nothing is proposed and nothing live changed.

Caveats: one feed of OANDA mid candles; the random entry is a market fill at a 5-minute open, while DOM, ONQ's limit and QM entries
fill at a price inside a candle (the re-walk starts at the first 5-minute candle whose range holds the real fill); a time exit counted
in 5-minute candles; financing at today's rate; the 200 draws of one trade come from about 250 candles of one month-hour, so the
random lists' spread is a lower bound on the uncertainty of the baseline (the month t of the excess carries the judged test).
