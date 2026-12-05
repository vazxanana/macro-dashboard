# The market tells us: a zone's CMP, its failure and its retest, on gold and the Nasdaq 100, 2024 onwards (result)

**Verdict: FAIL: 0 of 12 cells meet the discovery bar on 2024-01 to 2025-06 (best month t 0.79, gold H4 retest, +0.172R, n 51), so none was carried to confirmation; waiting for the CMP does no better than entering at the tap.**

Run 5 Dec 2026 exactly as pre-registered (`PREREGISTRATION.md`, committed alone first, ed91eefc7e). OANDA mid 5-minute candles,
gold through 2026-12-04, Nasdaq 100 CFD through 2026-11-23; every figure is R a trade net of costs (gold 0.30 a round trip,
Nasdaq 2.7e-5 x price, plus a buy's nightly financing), calendar-month t. Research only: nothing live changed.

## The rule as tested

An H1 or H4 EG zone (the base candle, wick to wick). On the next timeframe down (M15 for H1, H1 for H4): the first tap, then
within 24 candles whichever comes first, the **CMP** (an engulf or EF of the zone's side) or the **failure** (a close beyond the
far side). (a) CMP: trade with the zone, stop past it. (b) Failure: trade through it, stop past its other edge. (c) The failed
zone retested from the other side, with a CMP of that side. Target = the next zone on the way, at least 1R (none: 3R); market
entry at the next 5-minute open; time cap 48 h (H1) / 120 h (H4).

## The 12 cells

| Market | Zone > CMP | Leg | D 2024-01..2025-06 | C 2025-07..end | C at 2x cost | C buys / sells | Before 2020-23 | C placebo twin |
|---|---|---|---|---|---|---|---|---|
| Gold | 1H > 15M | (a) CMP, with the zone | +0.012R (n 429, t 0.13) | +0.009R (n 420, t 0.11) | -0.017R | +0.09 / -0.06 | -0.074R (n 1122, t -1.68) | -0.012R |
| Gold | 1H > 15M | (b) failed, through it | -0.122R (n 360, t -1.53) | -0.051R (n 365, t -0.72) | -0.082R | -0.05 / -0.05 | -0.145R (n 942, t -3.35) | -0.038R |
| Gold | 1H > 15M | (c) failed zone retest + CMP | -0.050R (n 181, t -0.43) | +0.071R (n 165, t 0.59) | +0.047R | +0.06 / +0.08 | -0.113R (n 452, t -1.74) | -0.148R |
| Gold | 4H > 1H | (a) CMP, with the zone | -0.031R (n 121, t -0.21) | -0.048R (n 116, t -0.37) | -0.071R | -0.06 / -0.04 | -0.130R (n 335, t -1.58) | +0.043R |
| Gold | 4H > 1H | (b) failed, through it | +0.012R (n 118, t 0.17) | +0.237R (n 96, t 0.98) | +0.210R | +0.29 / +0.18 | +0.015R (n 289, t 0.16) | -0.071R |
| Gold | 4H > 1H | (c) failed zone retest + CMP | +0.172R (n 51, t 0.79) | +0.528R (n 47, t 1.97) | +0.501R | +0.44 / +0.60 | -0.108R (n 141, t -0.73) | -0.323R |
| Nasdaq | 1H > 15M | (a) CMP, with the zone | -0.033R (n 440, t -0.56) | -0.061R (n 425, t -0.75) | -0.071R | -0.09 / -0.02 | +0.020R (n 1166, t 0.59) | -0.069R |
| Nasdaq | 1H > 15M | (b) failed, through it | +0.007R (n 362, t 0.08) | +0.087R (n 356, t 0.83) | +0.073R | +0.11 / +0.07 | +0.012R (n 1064, t 0.22) | -0.019R |
| Nasdaq | 1H > 15M | (c) failed zone retest + CMP | -0.072R (n 182, t -0.77) | +0.177R (n 153, t 1.79) | +0.164R | +0.18 / +0.17 | +0.004R (n 480, t 0.06) | -0.102R |
| Nasdaq | 4H > 1H | (a) CMP, with the zone | +0.049R (n 110, t 0.36) | -0.103R (n 119, t -0.73) | -0.111R | -0.14 / -0.07 | -0.022R (n 368, t -0.32) | +0.103R |
| Nasdaq | 4H > 1H | (b) failed, through it | -0.043R (n 129, t -0.31) | +0.046R (n 101, t 0.36) | +0.038R | +0.07 / +0.03 | +0.184R (n 315, t 1.70) | +0.019R |
| Nasdaq | 4H > 1H | (c) failed zone retest + CMP | -0.341R (n 54, t -1.80) | +0.083R (n 53, t 0.46) | +0.076R | +0.27 / -0.02 | +0.287R (n 134, t 2.20) | +0.314R |

Discovery bar (n >= 40, mean > 0, month t >= 1.5): no cell meets it, so nothing went to confirmation and no Holm test was run.
The C column is shown for completeness only; it chose nothing. No cell is positive in all three periods with a month t of 2 in
any two of them. The gold H4 retest (c) is the strongest-looking row (+0.53R on C, n 47), but it lost on 2020-2023 (-0.11R,
n 141) and its D t was 0.79; the Nasdaq H4 retest lost -0.34R on D. These are small samples that swing from period to period.

## Does waiting for the CMP help? (the plain tap, reported only)

| Market | Zone | Plain tap: D | C | Before | Welch t, CMP (a) vs tap, D / C / Before |
|---|---|---|---|---|---|
| Gold | H1 | +0.003R (n 737, t 0.05) | -0.075R (n 758, t -1.06) | -0.127R (n 1973, t -3.80) | 0.09 / 0.90 / 0.97 |
| Gold | H4 | -0.132R (n 217, t -1.72) | +0.082R (n 194, t 0.55) | -0.109R (n 608, t -1.74) | 0.54 / -0.72 / -0.21 |
| Nasdaq | H1 | -0.095R (n 755, t -1.77) | -0.050R (n 734, t -0.65) | +0.051R (n 2073, t 0.91) | 0.64 / -0.11 / -0.44 |
| Nasdaq | H4 | -0.012R (n 219, t -0.12) | +0.101R (n 222, t 0.92) | -0.097R (n 646, t -1.35) | 0.35 / -1.06 / 0.76 |

Neither the tap nor the CMP entry pays on these targets; the CMP entry is never clearly better (largest Welch t 0.97). This
agrees with `grid6-dom-confirm` (2010-2019): an engulf inside the zone does not improve on the plain touch.

## How often "no CMP" ends in a failure (description, not a trade)

After the first tap, within 24 lower-timeframe candles: the CMP came first on 55-65 % of taps, the failure first on 33-43 %,
neither on 0.5-2.3 % (every period, both markets, both timeframes; `result.json` `taps`). So with this CMP (any engulf or EF of the
zone's side) a zone that does not give its CMP almost always fails within the window; the owner's description is right as a
description. But trading the failure through to the next zone (leg b) does not pay: gold H1 -0.12R / -0.05R / -0.15R on
D / C / Before, Nasdaq near zero.

## Exploratory, not judged (added after the run)

The owner's engulf method says "after an engulf forms, never enter immediately; wait for the return", and many first taps here
came on the candle right after the zone was known. Keeping only zones whose first tap came at least one full zone candle later
(`result.json` `exploratoryLateTap`) leaves the verdict unchanged: no cell is positive with month t >= 1.5 in both D and C. The
one row that looks better is Nasdaq H1 (c), the retest of a failed zone: +0.344R (n 79, t 2.44) on D, +0.245R (n 71, t 1.38)
on C, +0.101R (n 230, t 1.31) on 2020-23. It was picked by looking at 12 rows after the run, so it is a lead for its own
pre-registered test or a forward paper record, not a result.

## What it means for the owner

"The market tells us" holds as a reading: a tapped zone without an engulf of its side usually fails. As a mechanical rule on
gold and the Nasdaq 2024 onwards it is not an edge: waiting for the CMP does not beat entering at the tap, trading the failure
to the next zone does not pay, and the failed zone's retest is too thin and unstable to trust. Keep it in the reading, not in a
bot. Nothing in the desks or the live jobs changes.

Files: `study.mjs` (`node study.mjs <cache dir> <extra gold file>`), `result.json` (every cell with D / C / Before, buys and
sells, twice the cost, exits, placebo twins, the tap baseline, the tap outcomes and the exploratory view).
