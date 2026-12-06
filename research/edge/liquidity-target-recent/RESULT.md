# Untaken liquidity as the target of an M15 CHoCH, gold and the Nasdaq 100, 2024 onwards

Pre-registered (`PREREGISTRATION.md`, committed alone first). Event: an M15 CHoCH on the line of closes (`owner-qm` `major`, 3
closes a side), 07:00 UTC to 2 hours before the New York close, stop one cost past the M15 head's wick. Liquidity = the previous
New York day's high / low and the Asia (00:00-07:00 UTC) high / low, untaken since. **LIQ** = the CHoCH points at an untaken
level at least 1R away (target = the nearest such level); **AWAY** = no untaken level in its direction at all. Cleaned OANDA mid
5-minute candles, gold to 2026-12-04, NAS100 to 2026-11-23. `node study.mjs <cache dir> <extra gold file>`.

**Verdict: FAIL: no cell passed the discovery bar (2024-01 to 2025-06), so nothing was judged; untaken liquidity was not a better target than 2R or the nearest H1 swing in any market or entry, and price reached it no more often than the plain distance odds say.**

## Part A: does price go to the liquidity? (no costs, race to the level or the stop, 5-day horizon)

| Market, period | LIQ events | Reached the level first | Fair odds from the distances | Excess (t) | AWAY excess (t) | LIQ minus AWAY, Welch t |
|---|---:|---:|---:|---:|---:|---:|
| Gold D 2024-01 to 2025-06 | 339 | 30.7 % | 34.4 % | -3.8 pts (-1.57) | +4.5 pts (0.94) | -1.54 |
| Gold C 2025-07 to 2026-12 | 301 | 31.2 % | 33.4 % | -2.1 pts (-0.81) | -1.2 pts (-0.22) | -0.14 |
| Gold 2020-2023 | 855 | 33.8 % | 34.5 % | -0.7 pts (-0.44) | -2.0 pts (-0.75) | 0.42 |
| NAS100 D | 347 | 32.3 % | 30.2 % | +2.1 pts (0.90) | +2.1 pts (0.57) | -0.01 |
| NAS100 C | 342 | 33.3 % | 33.1 % | +0.2 pts (0.08) | -10.9 pts (-2.82) | 2.42 |
| NAS100 2020-2023 | 933 | 31.0 % | 31.4 % | -0.5 pts (-0.32) | -8.3 pts (-3.70) | 2.92 |

- The level sat a median 1.8-2.2R from the CHoCH close. It was reached first about a third of the time, exactly what a
  driftless price gives for that distance: the liquidity does not pull price toward it. Only 13-21 % reached it before that
  day's New York close.
- No single level stands out across periods (gold PDH 43 % against 35-37 % fair on D and C, but 35 % against 35 % on
  2020-2023; gold Asia low below fair on D and C).
- The one steady pattern is on the Nasdaq and on the control side: a CHoCH whose way has NO untaken level left (the day's
  high / low already taken) reached a matching pseudo-target 8-11 points LESS often than fair on 2020-2023 and on C (not on D).
  That fits the owner's "never buy at the high after the high is taken", but it is descriptive and gold does not show it.

## Part B: trades (LIQ events, net R a trade after costs)

| Cell | D n | D net (month t) | C n | C net (month t) | 2020-23 n | 2020-23 net (month t) |
|---|---:|---:|---:|---:|---:|---:|
| Gold, market at CHoCH, LIQ | 306 | -0.138 (-2.77) | 282 | -0.025 (-0.32) | 796 | -0.070 (-1.66) |
| Gold, market, 2R | 306 | -0.170 (-3.54) | 281 | -0.027 (-0.35) | 788 | -0.095 (-2.36) |
| Gold, market, H1 swing | 318 | -0.104 (-2.81) | 287 | -0.007 (-0.10) | 819 | -0.034 (-0.86) |
| Gold, limit at QM, LIQ | 161 | -0.152 (-2.03) | 145 | +0.150 (0.64) | 434 | -0.149 (-1.90) |
| Gold, limit, 2R | 163 | -0.121 (-1.96) | 146 | -0.066 (-0.55) | 434 | -0.140 (-2.59) |
| Gold, limit, H1 swing | 162 | -0.203 (-3.55) | 145 | +0.208 (0.99) | 438 | -0.115 (-1.61) |
| NAS100, market, LIQ | 327 | -0.024 (-0.34) | 316 | -0.026 (-0.40) | 879 | -0.045 (-0.89) |
| NAS100, market, 2R | 328 | +0.044 (0.59) | 317 | -0.014 (-0.20) | 875 | -0.057 (-1.21) |
| NAS100, market, H1 swing | 339 | -0.015 (-0.22) | 327 | +0.034 (0.47) | 897 | +0.001 (0.03) |
| NAS100, limit, LIQ | 171 | -0.093 (-0.69) | 173 | -0.272 (-3.56) | 518 | -0.047 (-0.49) |
| NAS100, limit, 2R | 172 | -0.027 (-0.24) | 175 | -0.081 (-1.52) | 521 | -0.061 (-1.07) |
| NAS100, limit, H1 swing | 172 | +0.023 (0.16) | 175 | -0.183 (-1.86) | 518 | +0.056 (0.56) |

- The discovery bar was n >= 60, net > 0, month t >= 2 and sells not losing; the best discovery month t of any cell was +0.59
  (NAS100 market, 2R, +0.044R, n 328). No finalist, so no Holm, twice-cost or placebo-twin judgement was needed (all are in
  `result.json` for every cell and period, buys and sells apart).
- Gold's limit cells are positive on C (+0.15R, +0.21R) but on month t under 1, from a few far wins (planned R:R 6.8-7.6, 29-32 %
  won), after losing on D and on 2020-2023: noise, not a lead.
- **Liquidity against the other targets, same events, on C**: gold market LIQ minus 2R -0.011R (t -0.4), minus H1 -0.020R
  (t -0.5); gold limit +0.216R (t 1.21) and -0.058R (t -0.87); NAS100 market -0.014R (t -0.4) and -0.058R (t -1.09); NAS100
  limit -0.202R (t -2.42) and -0.088R (t -1.54). "Liquidity is better" (both > 0 with t >= 2) holds for none of the four.

Detail: the limit at the QM is cancelled when price first moves 1R past the CHoCH close; a 5-minute candle that both does that
and touches the QM was counted as moved away (the pre-registration did not say; it applies to every target alike). The QM sits
close to the head on the line of closes, so the limit's R is small and the targets are 5-10R away for LIQ and H1.

## What it means
The owner's "the target is where the liquidity sits" is a sound way to read where a move is going, but as a mechanical target
it adds nothing on gold or the Nasdaq since 2024: the previous day's and Asia's highs / lows are reached as often as their
distance alone predicts, and trading the M15 CHoCH toward them loses or makes nothing after costs, no better than a plain 2R or
the nearest H1 swing. Together with `m15-move-gold`, `owner-qm` and `gold-qm-recent`, the M15 CHoCH has now been tried with an
M15-zone target, the pullback start, fixed R, the nearest H1 swing and the day's liquidity. The one hint worth keeping in the
reading (not a rule): on the Nasdaq a turn whose way has no liquidity left tends to stall. No rule is changed (rule 3); this
does not judge the owner's own choice of trades.
