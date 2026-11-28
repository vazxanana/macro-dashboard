# gold-h4-ef-holdout: result (28 Nov 2026)

**Verdict: FAIL.** The family does not hold either.

Pre-registered in `PREREGISTRATION.md` (committed alone first, with the 56 frozen rules in `family.json`). One run, OANDA mid gold
5-minute candles grouped to H4, 2007-01-01 to 2021-01-01, the engine's own `simulate4` at its gold cost. These years were never
loaded by the auto-4 search that found the rules.

## The lead rule (`xau|4h|ef96|noctx|mkt|atr|both|none|3|3`)

| | trades | R a trade | month t |
|---|---|---|---|
| Research years 2021 to now (where it was found) | 387 | +0.120 | 4.10 |
| **2007-2020, after costs** | 929 | **−0.047** | **−2.41** |
| 2007-2020, before costs | 929 | −0.032 | −1.67 |
| 2007-2013 | 477 | −0.037 | −1.36 |
| 2014-2020 | 452 | −0.056 | −2.08 |
| Side flipped | 921 | +0.019 | 0.88 |
| Longs only | 522 | −0.005 | −0.18 |
| Shorts only | 527 | −0.059 | −2.04 |

Twelve of the fourteen years are negative (2008 and 2020 slightly positive). Every pre-registered condition fails: the mean is
below zero, the month t is −2.41, both halves lose, and the flipped rule does not lose.

## The family (56 rules)

23 of 56 are positive after costs on 2007-2020 (two thirds needed), the median mean is −0.009R a trade and the median month t is
−0.18: **the family does not hold.** The positive ones are mostly long-only rules (the best: `ef24`, limit 0.25 ATR, long, 2 ATR
stop, 3R, +0.109R, n 549, month t 2.38), which is gold's drift over these years, not the failure trigger. The worst lose clearly
(`ef96`, candle stop, 1R: −0.136R, t −3.84).

## What it means

The gold H4 engulf-failure results of the auto-4 run, its two leads among them, were the best of about 1.9 million tries on
2021-26 and do not repeat on the fourteen years before. Not an edge; no forward record and no broker pricing for them. Nothing
live changed. Do not test variants of this family on 2007-2020 now that it has been read. The long-only gold lean is the same
drift every earlier gold study found.
