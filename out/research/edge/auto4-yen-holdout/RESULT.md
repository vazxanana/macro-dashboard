# auto4-yen-holdout: result (28 Nov 2026)

**Verdict: FAIL, 0 of 2.** The family does not hold on either pair.

Pre-registered in `PREREGISTRATION.md` (committed alone first, with the 383 frozen rules and the two primaries in `family.json`).
One run, OANDA mid 5-minute candles, 2007-01-01 to 2021-01-01, the engine's own `simulate4` at its cost of each pair. These years
were never loaded by the auto-4 search that found the rules.

## The two primaries (each market's best rule on 2021 to now)

| | 2021 to now (found) | 2007-2020 after costs | before costs | 2007-13 | 2014-20 | side flipped | Holm p |
|---|---|---|---|---|---|---|---|
| USD/JPY `4h ef12 long 1.5 ATR 3R` | +0.31R, t 4.43 | −0.039R (n 666, t −0.88) | −0.021R | −0.034R | −0.044R | +0.034R | 0.81 |
| EUR/JPY `30m eg & choch long 1.5 ATR 1.5R` | +0.30R, t 4.98 | +0.014R (n 646, t 0.27) | +0.054R | −0.012R | +0.041R | −0.065R | 0.79 |

Neither is near the bar (month t 2, both halves positive).

## The family

| | positive after costs | median R a trade | median month t |
|---|---|---|---|
| USD/JPY, 289 rules | 94 (33 %) | −0.029 | −0.58 |
| USD/JPY long only, 217 | 60 | −0.032 | −0.67 |
| EUR/JPY, 94 rules | 51 (54 %) | +0.005 | +0.09 |

Two thirds positive with a median above zero were needed: **the family does not hold.** Of the 383 rules, 7 have a month t of 2
or more and 28 of −2 or less; about 10 at +2 would be expected by chance alone. The best (an EUR/JPY H1 engulf failure with the
200-hour trend, no target: +0.219R, n 976, t 3.46) is one pick among 383 after the result, not evidence.

## What it means

The yen results of the auto-4 run were the rising USD/JPY of 2021-24 seen many times: on the fourteen years before, the long rules
lose and the rest are about zero. With `gold-h4-ef-holdout` the same day: the auto-4 run's two biggest families do not repeat
before 2021. Not an edge; nothing live changed; no variants on these years. The EUR/JPY engulf-retest sell, priced at the broker
on 27-28 Nov, is a different rule (auto-3, a sell) and its forward record goes on.
