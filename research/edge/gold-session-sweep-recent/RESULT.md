# Gold session sweep, 2024 onwards: result

**Verdict: FAIL: 0 of 12 cells met the discovery bar (2024-01 to 2025-06), so none was judged; the best on discovery, fvg-lon-1R, made −0.009R a trade after costs (n 78, month t −0.09), and every cell lost on discovery after costs.**

Research only: nothing live reads this folder; no rule, size, stop or config changed. ICT stays a separate edge.

One run of `study.mjs` (unchanged after the run) on OANDA mid 5-minute gold candles, 2019-12 to 2026-12-04 (562,240 cleaned
candles; the shared cache plus the extra file to 4 Dec). 1,820 UTC weekdays read; 11 had no usable Asia range and 21 no usable
previous day. Costs $0.30 a round trip; no trade was held over a rollover (financing 0, checked: the most nights of any trade is 0).
Rules, periods and tests exactly as in `PREREGISTRATION.md` (committed alone first, 8fbbf3563d).

## The pre-registered choice

A cell needed on discovery D (2024-01-01 to 2025-06-30, 18 months) n >= 60, net R a trade after costs above 0 and month t >= 1.5.
**No cell came close: all 12 lost after costs on D** (best month t −0.09). So nothing is judged on C and Holm has nothing to run
over; the verdict is FAIL as pre-registered. The confirmation figures below are description only and must not be read as a test.

## Every cell (net R a trade after costs; t = calendar-month t)

| Cell | D n | D net | D t | C n | C net | C t | C at 2x | C before costs | C buys n / net | C sells n / net | C twin | E n | E net | E t |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| choch-lon-1R | 73 | −0.098 | −0.88 | 60 | −0.025 | −0.20 | −0.051 | +0.001 | 29 / −0.160 | 31 / +0.101 | −0.027 | 234 | −0.067 | −1.05 |
| choch-lon-2R | 73 | −0.291 | −1.95 | 60 | −0.024 | −0.13 | −0.050 | +0.002 | 29 / −0.149 | 31 / +0.092 | +0.081 | 234 | −0.050 | −0.54 |
| choch-lon-other | 42 | −0.100 | −0.44 | 52 | +0.161 | 0.65 | +0.135 | +0.187 | 25 / +0.202 | 27 / +0.122 | +0.146 | 129 | +0.006 | 0.04 |
| choch-ny-1R | 67 | −0.096 | −1.10 | 49 | −0.142 | −1.16 | −0.158 | −0.127 | 25 / −0.195 | 24 / −0.088 | +0.111 | 191 | +0.099 | 1.70 |
| choch-ny-2R | 67 | −0.177 | −1.95 | 49 | −0.106 | −0.71 | −0.122 | −0.090 | 25 / −0.243 | 24 / +0.036 | +0.091 | 191 | +0.086 | 1.21 |
| choch-ny-other | 30 | −0.291 | −2.61 | 33 | −0.126 | −0.63 | −0.145 | −0.107 | 18 / −0.160 | 15 / −0.085 | +0.127 | 71 | +0.004 | 0.03 |
| fvg-lon-1R | 78 | −0.009 | −0.09 | 53 | +0.101 | 0.90 | +0.059 | +0.142 | 30 / −0.084 | 23 / +0.342 | −0.222 | 271 | −0.076 | −1.38 |
| fvg-lon-2R | 94 | −0.100 | −0.80 | 65 | +0.228 | 1.26 | +0.183 | +0.273 | 33 / −0.021 | 32 / +0.485 | −0.335 | 312 | −0.045 | −0.72 |
| fvg-lon-other | 95 | −0.318 | −2.10 | 71 | +0.592 | 1.43 | +0.542 | +0.641 | 37 / +0.696 | 34 / +0.478 | −0.487 | 292 | −0.126 | −1.13 |
| fvg-ny-1R | 66 | −0.096 | −0.93 | 59 | −0.269 | −3.27 | −0.289 | −0.248 | 33 / −0.331 | 26 / −0.190 | +0.228 | 196 | −0.132 | −2.14 |
| fvg-ny-2R | 74 | −0.120 | −1.34 | 69 | −0.175 | −1.73 | −0.198 | −0.153 | 37 / −0.192 | 32 / −0.156 | +0.303 | 234 | −0.123 | −1.49 |
| fvg-ny-other | 63 | −0.237 | −1.92 | 61 | −0.221 | −1.81 | −0.246 | −0.197 | 31 / −0.061 | 30 / −0.387 | +0.406 | 179 | −0.291 | −3.36 |

D = 2024-01 to 2025-06 (18 months), C = 2025-07 to 2026-12-04 (18 months), E = 2020-2023 (48 months). "Twin" = the same entries
taken on the other side with the same risk and target distance.

## What it shows

- **The kill-zone raid reversal is not an edge on gold in 2024-25**, the window the cells were chosen on: 12 of 12 cells lose
  after costs there, 11 of 12 lose before costs too. It matches the older studies of the same idea (`session-sweep`,
  `asia-sweep-ifvg`, `pdhl-sweep-m5-shift`, `smc-sweep-fvg`, `grid7-wide-sweeps`, all FAIL or too thin on 2005-2026).
- **New York is the worst place for it**: all six New York cells lose on D and on C; fvg-ny-1R loses on every window
  (E −0.132R t −2.14, D −0.096R, C −0.269R t −3.27). A New York raid of an untouched Asia or previous-day level on gold tends to
  keep going, not to reverse.
- **The London FVG cells turned positive on C only** (fvg-lon-other +0.592R, n 71, t 1.43; fvg-lon-2R +0.228R, t 1.26), after
  losing on D (−0.318R, −0.100R) and on 2020-2023 (−0.126R, −0.045R). A sign that flips from one 18-month block to the next,
  in the period of gold's fastest moves, is what noise and a changing market look like, not a rule; and C was looked at here, so
  it can no longer test this cell. It could only be checked on months after 4 Dec 2026.
- **Exits**: most trades end at the stop (for example fvg-lon-other on D: 72 stops, 13 targets, 10 time exits); the
  median risk is about 7-9 in price for the London FVG limit and 14-23 for the other cells, so the 0.30 cost is small (about 0.01-0.05R);
  what loses is the reversal itself, not the cost.
- **Which level was swept**: about 90 % of London trades come from the Asia range, New York trades about three quarters Asia and one
  quarter the previous day.

What it does NOT show: anything about reading these raids by eye with other context (higher-timeframe draw on liquidity, news,
SMT), other trigger or entry definitions, other markets, or the broker's own prices (OANDA mid candles, fixed costs).

Files: `PREREGISTRATION.md`, `study.mjs`, `result.json` (every cell on D, C and E: at 1x and 2x costs, before costs, buys and sells,
exits, by year, the twin, the level kind; every D and C trade as [time, side, net R]). Test: `tests/gold-session-sweep-recent.test.mjs`.
